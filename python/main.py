import sys
from flask import Flask, jsonify, request

from regresja import BladWalidacjiDanych, wycen_mieszkanie

app = Flask(__name__)


@app.route("/")
def index():
    return jsonify({
        "status": "online",
        "service": "AI & Analytics Service",
        "python_version": sys.version,
    })


@app.route("/health")
def health():
    return jsonify({"status": "healthy"}), 200


@app.route("/api/ai/predict-price", methods=["POST"])
def predict_price():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Wymagany poprawny obiekt JSON w tresci zadania."}), 400

    try:
        wynik = wycen_mieszkanie(payload)
        return jsonify(wynik), 200
    except BladWalidacjiDanych as err:
        return jsonify({
            "error": "Blad walidacji danych wejsciowych.",
            "details": err.szczegoly,
        }), 422


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
