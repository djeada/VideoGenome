"""MCP server: connect any agent (Claude Code, Cursor, an Agent SDK app) to VideoGenome.

    videogenome mcp --pipeline procedural --workspace ~/videogenome-runs

The agent browses the library, reads a template's slot contracts, writes the
copy itself (it *is* the writer), checks it with the same validator `fill`
uses, and renders through the operator's pipeline. It can also hand over HTML
it wrote and get a frame-exact video back, unchanged. Contact sheets come back
as images so a vision-capable agent can judge its own output.

The operator fixes the pipeline and workspace when starting the server; no tool
accepts a pipeline, provider, command, endpoint or file outside the workspace.
Protocol: JSON-RPC 2.0 over stdio (newline-delimited), MCP tools and prompts.
"""
from __future__ import annotations

import base64
import json
import math
import sys
import traceback
from pathlib import Path
from typing import Any, Callable, TextIO

from videogenome import __version__, styles
from videogenome.compiler import ProductionError
from videogenome.direct import STORYBOARD
from videogenome.service import Service
from videogenome.requests import (
    ASPECT, BRIEF, CAPTURE_PROPERTIES, COPY_PROPERTIES, FILM_SECONDS, FORMATS, IDENTIFIER, NAME, PREVIEW_PROPERTIES,
    object_schema, parse_request, validate_request,
)

PROTOCOL_VERSIONS = ("2025-06-18", "2025-03-26", "2024-11-05")

INSTRUCTIONS = """VideoGenome turns briefs into finished, measured videos from expert-locked templates.
Workflow: `library` (what can be made, by readiness) -> `template` (slot contracts and examples) ->
write copy for the slots yourself -> `check_inputs` (fix every issue it reports; pass the brief so
names, quotes and numbers are matched against it) -> `render` -> look at the returned contact sheet.
When no template tells the story the brief needs, do not force one: call `design_film` with a storyboard
(which shots, in what order, what each is for; `arcs` has story shapes to start from). It returns a new
template id; write its slots, `check_inputs` and `render` as usual.
When the person names a look, call `styles` or `style` and set exactly the inputs it lists on that
template. If a style is described only or does not fit the template, say so and offer its fallbacks;
never substitute another look silently, and keep its truthfulness note (a simulated craft is not a
photographed one).
A template's `formats` lists every aspect ratio it is authored for (e.g. 16:9, 9:16, 1:1); pass
`formats` to `render` to deliver one job in several of them.
Never invent names, quotes, testimonials, numbers or dates: slots marked VERBATIM must use the
brief's exact words. To render code you wrote, call `capture_html` with a self-contained page that
animates with requestAnimationFrame/CSS/timers (it runs unmodified on a virtual clock; shared
libraries are at /_lib/vg-scene/vg-scene.js and /_lib/three/three.module.min.js).
Prompt-level classes come with authoring prompts (MCP prompts named author-<genome>)."""


def _tool(name: str, description: str, properties: dict, required: list[str] | None = None) -> dict:
    return {"name": name, "description": description,
            "inputSchema": object_schema(properties, tuple(required or []))}


TOOLS = [
    _tool("library", "List every class of video by readiness: template (give a brief, get a video), "
          "code (recipes with params) or prompt (authoring prompt only).",
          {"level": {"enum": ["template", "code", "prompt"]}, "family": {"type": "string"}}),
    _tool("genome", "Describe one class of video, including its authoring prompt.",
          {"id": IDENTIFIER}, ["id"]),
    _tool("styles", "Named looks and motion treatments (pixel art, paper craft, whiteboard...), independent of "
          "story and delivery. Each says which template and input values render it, or that it is described only.",
          {"query": {"type": "string", "maxLength": 200}, "level": {"enum": ["template", "code", "prompt"]},
           "narrative": {"enum": list(styles.NARRATIVES)},
           "aspect": {"enum": ["16:9", "9:16", "1:1"]}}),
    _tool("style", "One style by id, title or alias: look and motion tokens, truthfulness note, limits, nearest "
          "alternatives and the template inputs that select it.", {"name": IDENTIFIER}, ["name"]),
    _tool("arcs", "Story arcs (problem-agitate-solve, before-after-bridge, myth-buster...): typed beats, what each "
          "suits, what the brief must supply and the templates that tell it. With a name, one arc in full; with "
          "seconds too, a shot list for the scene.directed-film recipe whose copy you still have to write.",
          {"name": IDENTIFIER, "seconds": {"type": "number", "minimum": 10, "maximum": 90}}),
    _tool("design_film", "Make a new template for a story no existing one tells, from a storyboard: 3 to 9 shots, each "
          "a kind of staging, its role and its purpose. No code, copy or timing. Kinds: statement (one line), question, "
          "object (a drawn prop, named), number (one the brief states), versus (two sides), journey (2-4 ordered "
          "stages), stack (2-5 short items), correction (claim struck out, fact), signoff (last shot, once). Returns "
          "the template id and its slots, or what to change.",
          {"storyboard": STORYBOARD, "brief": {**BRIEF, "minLength": 1}, "seconds": FILM_SECONDS, "aspect": ASPECT},
          ["storyboard", "brief"]),
    _tool("templates", "List ready-to-fill templates with format, duration and whether text alone renders them.", {}),
    _tool("template", "Slot contracts for one template: every text slot, its limits (characters, spoken words, "
          "enum choices), whether it is VERBATIM, worked copy examples, media inputs and quality gates.",
          {"id": IDENTIFIER}, ["id"]),
    _tool("check_inputs", "Check proposed slot values exactly as the renderer will (copy fitting with the real "
          "font, caption limits, narration length, enums, verbatim grounding against the brief), and load "
          "code-rendered scenes with the copy in each delivery format (default: all) to catch text that "
          "cannot fit the frame.",
          COPY_PROPERTIES,
          ["template", "inputs"]),
    _tool("render", "Render a template from slot values you wrote: produces media with the operator's pipeline, "
          "renders, runs the gates and returns the video, review page, gate results and a contact sheet image. "
          "Pass formats (e.g. [\"all\"] or [\"16x9\", \"9x16\"]) for one video per delivery format the "
          "template lists; each gets its own gates and contact sheet.",
          {**COPY_PROPERTIES, "name": NAME, "formats": FORMATS},
          ["template", "inputs"]),
    _tool("fill_from_brief", "Let the operator's configured writer model fill a template from a brief "
          "(only when the server's pipeline has a writer; otherwise write the copy yourself).",
          {"template": IDENTIFIER, "brief": {**BRIEF, "minLength": 1}}, ["template", "brief"]),
    _tool("recipes", "List code recipes (scenes, backgrounds, music, sound) with their parameter schemas and presets.",
          {"media": {"enum": ["video", "image", "audio"]}}),
    _tool("preview_recipe", "Render one recipe with a preset and parameter overrides; returns the file and a "
          "contact sheet image.",
          PREVIEW_PROPERTIES, ["recipe"]),
    _tool("capture_html", "Render a self-contained HTML animation you wrote, unmodified, frame-exactly (virtual "
          "clock for rAF/performance.now/Date/timers/CSS/WAAPI; Web Audio is recorded in sync). Network is "
          "blocked; import shared libraries from /_lib/. Returns the video and a contact sheet image.",
          CAPTURE_PROPERTIES, ["html"]),
    _tool("runs", "List recent runs in the workspace with their outputs and gate results.",
          {"limit": {"type": "integer", "minimum": 1, "maximum": 1000}}),
]


class Server:
    def __init__(self, service: Service, out: TextIO = sys.stdout) -> None:
        self.service = service
        self.out = out
        self.schemas = {tool["name"]: tool["inputSchema"] for tool in TOOLS}
        self.handlers: dict[str, Callable[[dict], Any]] = {
            "library": lambda a: self.service.library(a.get("level"), a.get("family")),
            "genome": lambda a: self.service.genome(a["id"]),
            "styles": lambda a: self.service.styles(**a),
            "style": lambda a: self.service.style(a["name"]),
            "arcs": lambda a: self.service.arcs(a.get("name"), a.get("seconds")),
            "design_film": lambda a: self.service.design_film(
                a["storyboard"], a["brief"], seconds=a.get("seconds"), aspect=a.get("aspect", "9x16"), author="agent (MCP)"),
            "templates": lambda a: self.service.templates(),
            "template": lambda a: self.service.template(a["id"]),
            "check_inputs": lambda a: self.service.check_inputs(a["template"], a["inputs"], a.get("brief"),
                                                                formats=a.get("formats"), layout=True),
            "render": lambda a: self.service.render(a["template"], a["inputs"], brief=a.get("brief"),
                                                    author="agent (MCP)", name=a.get("name"),
                                                    formats=a.get("formats")),
            "fill_from_brief": lambda a: self.service.fill(a["template"], a["brief"]),
            "recipes": lambda a: self.service.recipes(a.get("media")),
            "preview_recipe": lambda a: self.service.preview_recipe(
                a["recipe"], preset=a.get("preset"), params=a.get("params"), size=a.get("size", "1280x720"),
                fps=a.get("fps", 30), duration=a.get("duration", 6.0), seed=a.get("seed", 1)),
            "capture_html": lambda a: self.service.capture(
                html=a["html"], size=a.get("size", "1920x1080"), fps=a.get("fps", 30),
                duration=a.get("duration", 10.0), seed=a.get("seed", 1), click=a.get("click"), audio=a.get("audio", True),
                params=a.get("params"), name=a.get("name", "agent-capture")),
            "runs": lambda a: self.service.workspace.runs(a.get("limit", 20)),
        }

    # ---- transport ----------------------------------------------------------------
    def send(self, message: dict) -> None:
        self.out.write(json.dumps(message, ensure_ascii=True) + "\n")
        self.out.flush()

    def serve(self, stream: TextIO = sys.stdin) -> None:
        for line in stream:
            line = line.strip()
            if not line:
                continue
            try:
                message = parse_request(line)
            except (ValueError, RecursionError):
                self.send({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}})
                continue
            reply = self.handle(message)
            if reply is not None:
                self.send(reply)

    def handle(self, message: object) -> dict | None:
        ident = message.get("id") if isinstance(message, dict) else None

        def error(code: int, detail: str) -> dict:
            return {"jsonrpc": "2.0", "id": ident, "error": {"code": code, "message": detail}}

        if (not isinstance(message, dict) or message.get("jsonrpc") != "2.0"
                or not isinstance(message.get("method"), str)
                or isinstance(ident, bool) or not isinstance(ident, (str, int, float, type(None)))
                or isinstance(ident, float) and not math.isfinite(ident)):
            ident = None
            return error(-32600, "Invalid Request")
        notification = "id" not in message
        if not isinstance(message.get("params", {}), dict):
            return None if notification else error(-32602, "params must be an object")
        if notification:  # Tool calls require a request id; notifications never start a render.
            return None
        try:
            result = self.dispatch(message["method"], message.get("params", {}))
        except (KeyError, ProductionError, TypeError, ValueError) as exc:
            return error(-32602, str(exc))
        except LookupError as exc:
            return error(-32601, str(exc))
        except Exception:  # Keep the stdio session usable after an unexpected failure.
            traceback.print_exc(file=sys.stderr)
            return error(-32603, "Internal error")
        return {"jsonrpc": "2.0", "id": ident, "result": result}

    def dispatch(self, method: str, params: dict) -> dict:
        if method == "initialize":
            requested = params.get("protocolVersion")
            return {"protocolVersion": requested if requested in PROTOCOL_VERSIONS else PROTOCOL_VERSIONS[0],
                    "capabilities": {"tools": {"listChanged": False}, "prompts": {"listChanged": False}},
                    "serverInfo": {"name": "videogenome", "version": __version__},
                    "instructions": INSTRUCTIONS}
        if method == "ping":
            return {}
        if method == "tools/list":
            return {"tools": TOOLS}
        if method == "tools/call":
            validate_request(params, object_schema({"name": IDENTIFIER, "arguments": {"type": "object"},
                                                     "_meta": {"type": "object"}}, ("name",)))
            return self.call(params["name"], params.get("arguments", {}))
        if method == "prompts/list":
            return {"prompts": [{"name": f"author-{row['id']}", "title": f"Author: {row['title']}",
                                 "description": f"[{row['level']}] {row['summary']}"}
                                for row in self.service.library()]}
        if method == "prompts/get":
            validate_request(params, object_schema({"name": IDENTIFIER, "arguments": {"type": "object"},
                                                     "_meta": {"type": "object"}}, ("name",)))
            name = params["name"]
            if not name.startswith("author-"):
                raise LookupError(f"Unknown prompt {name!r}")
            genome = self.service.genome(name.removeprefix("author-"))
            return {"description": genome["summary"],
                    "messages": [{"role": "user", "content": {"type": "text", "text": genome["prompt_text"]}}]}
        if method in ("resources/list", "resources/templates/list"):
            return {"resources": []} if method == "resources/list" else {"resourceTemplates": []}
        raise LookupError(f"Method not found: {method}")

    def call(self, name: str, arguments: dict) -> dict:
        handler = self.handlers.get(name)
        if handler is None:
            return {"isError": True, "content": [{"type": "text", "text": f"Unknown tool {name!r}"}]}
        try:
            validate_request(arguments, self.schemas[name])
            result = handler(arguments)
        except (ProductionError, KeyError, ValueError, TypeError) as exc:
            return {"isError": True, "content": [{"type": "text", "text": f"{type(exc).__name__}: {exc}"}]}
        except Exception as exc:  # noqa: BLE001 - report, never crash the session
            return {"isError": True, "content": [{"type": "text", "text": f"Internal error: {exc}\n"
                                                  + traceback.format_exc(limit=3)}]}
        content = [{"type": "text", "text": json.dumps(result, indent=2, ensure_ascii=False, default=str)}]
        sheets = []
        if isinstance(result, dict):  # One contact sheet per delivery format.
            rows = result.get("formats") if isinstance(result.get("formats"), list) else [result]
            sheets = [row.get("contact_sheet") for row in rows if isinstance(row, dict)]
        for sheet in sheets:
            if sheet and Path(sheet).is_file() and Path(sheet).stat().st_size < 4_000_000:
                content.append({"type": "image", "mimeType": "image/jpeg",
                                "data": base64.b64encode(Path(sheet).read_bytes()).decode()})
        return {"content": content, "isError": False}
