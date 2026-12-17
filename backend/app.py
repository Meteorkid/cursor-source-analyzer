import json
import os
from flask import Flask, jsonify, request
from flask_cors import CORS

from license_client import LicenseClient

app = Flask(__name__)
CORS(app)

# 官方包才启用 7 天试用/激活锁定；MIT 自行构建不受限制（见 license_client）。
license_client = LicenseClient()


@app.before_request
def enforce_license():
    if not request.path.startswith("/api/") or request.path == "/api/license/status":
        return None
    status = license_client.ensure()
    if status["allowed"]:
        return None
    return jsonify({
        "error": "license_locked",
        "message": status["message"],
        "activationCommand": status.get("activationCommand"),
    }), 403


@app.route("/api/license/status")
def license_status():
    return jsonify(license_client.ensure())

DATA_DIR = os.path.join(os.path.dirname(__file__), "data")


def load_json(filename):
    filepath = os.path.join(DATA_DIR, filename)
    with open(filepath, "r", encoding="utf-8") as f:
        return json.load(f)


@app.route("/api/overview")
def overview():
    return jsonify(load_json("overview.json"))


@app.route("/api/architecture")
def architecture():
    return jsonify(load_json("architecture.json"))


@app.route("/api/modules")
def modules():
    return jsonify(load_json("modules.json"))


@app.route("/api/flows")
def flows():
    return jsonify(load_json("flows.json"))


@app.route("/api/prompts")
def prompts():
    return jsonify(load_json("prompts.json"))


@app.route("/api/indexing")
def indexing():
    return jsonify(load_json("indexing.json"))


@app.route("/api/context")
def context():
    return jsonify(load_json("context.json"))


@app.route("/api/config")
def config():
    return jsonify(load_json("config.json"))


@app.route("/api/comparison")
def comparison():
    return jsonify(load_json("comparison.json"))


@app.route("/api/search")
def search():
    query = request.args.get("q", "").strip().lower()
    if not query:
        return jsonify([])

    results = []
    data_files = [
        "overview.json", "architecture.json", "modules.json", "flows.json",
        "prompts.json", "indexing.json", "context.json", "config.json", "comparison.json",
    ]

    for filename in data_files:
        try:
            data = load_json(filename)
        except Exception:
            continue
        _search_recursive(data, query, filename.replace(".json", ""), results)

    results.sort(key=lambda r: r.get("score", 0), reverse=True)
    return jsonify(results[:30])


def _search_recursive(obj, query, source_key, results, path=""):
    if isinstance(obj, dict):
        text_parts = []
        for key in ("name", "title", "description", "content", "label", "dimension"):
            if key in obj and isinstance(obj[key], str):
                text_parts.append(obj[key])
        if "details" in obj and isinstance(obj["details"], list):
            for d in obj["details"]:
                if isinstance(d, str):
                    text_parts.append(d)

        combined = " ".join(text_parts).lower()
        if query in combined:
            score = 0
            name_val = obj.get("name") or obj.get("title") or obj.get("label") or ""
            if query in name_val.lower():
                score += 10
            if query in (obj.get("description") or "").lower():
                score += 5
            confidence = obj.get("confidence", "")
            if confidence == "confirmed":
                score += 3

            preview = obj.get("description") or obj.get("content") or ""
            if not preview and "details" in obj and obj["details"]:
                preview = obj["details"][0] if isinstance(obj["details"][0], str) else ""

            results.append({
                "title": name_val or path or source_key,
                "content": preview[:200],
                "source": source_key,
                "confidence": confidence,
                "score": score,
            })

        for k, v in obj.items():
            _search_recursive(v, query, source_key, results, f"{path}.{k}")

    elif isinstance(obj, list):
        for i, item in enumerate(obj):
            _search_recursive(item, query, source_key, results, f"{path}[{i}]")


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5001, debug=True)
