import io
import os
import uuid
from datetime import date, datetime

import fitz
import pytesseract
from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
from PIL import Image, UnidentifiedImageError
from supabase import create_client


# ---------------------------------------------------------
# Configuration
# ---------------------------------------------------------

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"))

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024  # 10 MB

# Local Vite development origins. Add another origin through .env if needed.
allowed_origins = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173"
).split(",")
CORS(app, origins=[origin.strip() for origin in allowed_origins if origin.strip()])

# Keep the existing Windows Tesseract path, but allow an environment override.
TESSERACT_CMD = os.getenv(
    "TESSERACT_CMD",
    r"D:\Program Files\Tesseract-OCR\tesseract.exe"
)
if os.path.isfile(TESSERACT_CMD):
    pytesseract.pytesseract.tesseract_cmd = TESSERACT_CMD

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

supabase = None
if SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY:
    supabase = create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)


# ---------------------------------------------------------
# Land-record fields and validation
# ---------------------------------------------------------

REQUIRED_FIELDS = {
    "owner_name": "Owner Name",
    "survey_number": "Survey Number",
    "village": "Village",
    "district": "District",
}

TEXT_FIELDS = {
    "owner_name",
    "survey_number",
    "village",
    "district",
    "taluk",
    "hobli",
    "area",
    "area_unit",
    "document_type",
}

OPTIONAL_TEXT_FIELDS = {
    "taluk",
    "hobli",
    "area",
    "area_unit",
    "document_type",
}

NUMERIC_FIELDS = {"latitude", "longitude"}
DATE_FIELDS = {"document_date"}
EDITABLE_FIELDS = (
    TEXT_FIELDS | NUMERIC_FIELDS | DATE_FIELDS
)

ALLOWED_STATUSES = {"Verified", "Needs Review", "Processing"}


def extract_value_from_line(lines, index):
    """Read a value after ':' or from the following non-empty line."""
    line = lines[index]

    if ":" in line:
        value = line.split(":", 1)[1].strip()
        if value:
            return value
        if index + 1 < len(lines):
            return lines[index + 1].strip() or None

    return None


def extract_land_fields(text):
    """Extract common English/Kannada labels from OCR text."""
    fields = {
        "owner_name": None,
        "survey_number": None,
        "village": None,
        "district": None,
        "taluk": None,
        "hobli": None,
        "area": None,
        "area_unit": None,
    }

    lines = [line.strip() for line in text.splitlines() if line.strip()]

    label_map = {
        "owner_name": ("owner", "ಮಾಲೀಕರ ಹೆಸರು", "ಹಕ್ಕುದಾರ"),
        "survey_number": ("survey", "ಸರ್ವೆ", "ಸರ್ವೇ"),
        "village": ("village", "ಗ್ರಾಮ"),
        "district": ("district", "ಜಿಲ್ಲೆ"),
        "taluk": ("taluk", " ತಾಲೂಕು", "ತಾಲೂಕು"),
        "hobli": ("hobli", "ಹೋಬಳಿ"),
        "area": ("area", "extent", "ವಿಸ್ತೀರ್ಣ"),
    }

    for index, line in enumerate(lines):
        lower_line = line.lower()

        for field, labels in label_map.items():
            if any(label.lower() in lower_line for label in labels):
                value = extract_value_from_line(lines, index)
                if value:
                    fields[field] = value
                break

    return fields


def validate_land_fields(fields):
    missing_fields = []

    for key, label in REQUIRED_FIELDS.items():
        value = fields.get(key)
        if not isinstance(value, str) or not value.strip():
            missing_fields.append(label)

    if missing_fields:
        return {
            "status": "incomplete",
            "is_valid": False,
            "message": "Some required fields could not be detected.",
            "missing_fields": missing_fields,
        }

    return {
        "status": "valid",
        "is_valid": True,
        "message": "All required land-record fields were detected. Human verification is still required.",
        "missing_fields": [],
    }


# ---------------------------------------------------------
# OCR
# ---------------------------------------------------------

def perform_ocr(image):
    """Run Tesseract OCR using English and Kannada language data."""
    return pytesseract.image_to_string(image, lang="eng+kan")


def process_pdf(pdf_bytes):
    """Render each PDF page and run OCR over the rendered image."""
    all_text = []

    with fitz.open(stream=pdf_bytes, filetype="pdf") as pdf_document:
        for page in pdf_document:
            pixmap = page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
            image_bytes = pixmap.tobytes("png")

            with Image.open(io.BytesIO(image_bytes)) as image:
                page_text = perform_ocr(image)

            if page_text.strip():
                all_text.append(page_text)

    return "\n".join(all_text)


# ---------------------------------------------------------
# Helpers
# ---------------------------------------------------------

def database_not_configured():
    return supabase is None


def clean_optional_text(value, field_name):
    if value is None:
        return None
    if not isinstance(value, str):
        raise ValueError(f"{field_name} must be text or null.")
    cleaned = value.strip()
    return cleaned or None


def parse_coordinate(value, field_name):
    if value is None or value == "":
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        raise ValueError(f"{field_name} must be a number.")

    if field_name == "latitude" and not -90 <= number <= 90:
        raise ValueError("latitude must be between -90 and 90.")
    if field_name == "longitude" and not -180 <= number <= 180:
        raise ValueError("longitude must be between -180 and 180.")

    return number


def parse_document_date(value):
    if value is None or value == "":
        return None
    if not isinstance(value, str):
        raise ValueError("document_date must use YYYY-MM-DD format.")
    try:
        return date.fromisoformat(value).isoformat()
    except ValueError:
        raise ValueError("document_date must use YYYY-MM-DD format.")


def build_record_values(data, include_all=False):
    """Validate and normalize supported database fields from a JSON object."""
    values = {}

    fields_to_process = EDITABLE_FIELDS if include_all else (EDITABLE_FIELDS & data.keys())

    for field in fields_to_process:
        if field not in data:
            continue

        if field in TEXT_FIELDS:
            values[field] = clean_optional_text(data[field], field)
        elif field in NUMERIC_FIELDS:
            values[field] = parse_coordinate(data[field], field)
        elif field in DATE_FIELDS:
            values[field] = parse_document_date(data[field])

    return values


def database_error_response(message, status_code=500):
    app.logger.exception(message)
    return jsonify({
        "status": "error",
        "message": message,
    }), status_code


# ---------------------------------------------------------
# Health routes
# ---------------------------------------------------------

@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "message": "LandLens backend is running successfully",
        "status": "success",
    })


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "healthy",
        "service": "LandLens API",
    })


@app.route("/api/db-health", methods=["GET"])
def db_health():
    if database_not_configured():
        return jsonify({
            "status": "error",
            "message": "Supabase environment variables are missing.",
        }), 500

    try:
        supabase.table("land_records").select("id").limit(1).execute()
        return jsonify({
            "status": "success",
            "message": "Supabase database connection successful",
        })
    except Exception:
        return database_error_response(
            "Database connection failed. Check backend logs."
        )


# ---------------------------------------------------------
# Land-record API
# ---------------------------------------------------------

@app.route("/api/records", methods=["GET"])
def get_records():
    if database_not_configured():
        return jsonify({
            "status": "error",
            "message": "Supabase is not configured.",
        }), 500

    try:
        response = (
            supabase.table("land_records")
            .select("*")
            .order("created_at", desc=True)
            .execute()
        )
        return jsonify({
            "status": "success",
            "records": response.data or [],
        })
    except Exception:
        return database_error_response("Could not retrieve land records.")


@app.route("/api/records", methods=["POST"])
def save_record():
    if database_not_configured():
        return jsonify({
            "status": "error",
            "message": "Supabase is not configured.",
        }), 500

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({
            "status": "error",
            "message": "A JSON record is required.",
        }), 400

    try:
        record = build_record_values(data, include_all=True)

        # Existing required fields remain strings for compatibility.
        for field in REQUIRED_FIELDS:
            value = data.get(field)
            if not isinstance(value, str) or not value.strip():
                return jsonify({
                    "status": "error",
                    "message": f"{field} must be a non-empty string.",
                }), 400
            record[field] = value.strip()

        record.update({
            "record_code": f"LL-{uuid.uuid4().hex[:10].upper()}",
            # OCR completeness does not equal human verification.
            "status": "Needs Review",
            "file_name": str(data.get("file_name") or "").strip() or None,
            "ocr_text": str(data.get("ocr_text") or ""),
        })

        response = (
            supabase.table("land_records")
            .insert(record)
            .execute()
        )

        if not response.data:
            return jsonify({
                "status": "error",
                "message": "The record was not returned after saving.",
            }), 500

        return jsonify({
            "status": "success",
            "record": response.data[0],
        }), 201

    except ValueError as error:
        return jsonify({
            "status": "error",
            "message": str(error),
        }), 400
    except Exception:
        return database_error_response("Could not save land record.")


@app.route("/api/records/<string:record_id>", methods=["PATCH"])
def update_record(record_id):
    if database_not_configured():
        return jsonify({
            "status": "error",
            "message": "Supabase is not configured.",
        }), 500

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({
            "status": "error",
            "message": "A JSON request is required.",
        }), 400

    updates = {}

    try:
        updates.update(build_record_values(data))

        if "status" in data:
            if data["status"] not in ALLOWED_STATUSES:
                return jsonify({
                    "status": "error",
                    "message": "Invalid record status.",
                }), 400
            updates["status"] = data["status"]

        if not updates:
            return jsonify({
                "status": "error",
                "message": "No supported fields were provided for update.",
            }), 400

        updates["updated_at"] = datetime.now().astimezone().isoformat()

        response = (
            supabase.table("land_records")
            .update(updates)
            .eq("id", record_id)
            .execute()
        )

        if not response.data:
            return jsonify({
                "status": "error",
                "message": "Land record not found.",
            }), 404

        return jsonify({
            "status": "success",
            "record": response.data[0],
        })

    except ValueError as error:
        return jsonify({
            "status": "error",
            "message": str(error),
        }), 400
    except Exception:
        return database_error_response("Could not update land record.")


# ---------------------------------------------------------
# OCR API
# ---------------------------------------------------------

@app.route("/api/ocr", methods=["POST"])
def ocr():
    if "image" not in request.files:
        return jsonify({
            "status": "error",
            "message": "No file uploaded. Use the 'image' field.",
        }), 400

    uploaded_file = request.files["image"]

    if not uploaded_file.filename:
        return jsonify({
            "status": "error",
            "message": "No file selected.",
        }), 400

    filename = uploaded_file.filename.lower()
    file_bytes = uploaded_file.read()

    if not file_bytes:
        return jsonify({
            "status": "error",
            "message": "The uploaded file is empty.",
        }), 400

    try:
        if filename.endswith(".pdf"):
            text = process_pdf(file_bytes)
        else:
            with Image.open(io.BytesIO(file_bytes)) as image:
                image.load()
                text = perform_ocr(image)

        fields = extract_land_fields(text)
        validation = validate_land_fields(fields)

        return jsonify({
            "status": "success",
            "text": text,
            "fields": fields,
            "validation": validation,
        })

    except (fitz.FileDataError, UnidentifiedImageError):
        return jsonify({
            "status": "error",
            "message": "The uploaded file is not a valid PDF or supported image.",
        }), 400
    except pytesseract.TesseractNotFoundError:
        app.logger.exception("Tesseract executable was not found.")
        return jsonify({
            "status": "error",
            "message": "Tesseract OCR was not found. Check TESSERACT_CMD.",
        }), 500
    except Exception:
        app.logger.exception("OCR processing failed.")
        return jsonify({
            "status": "error",
            "message": "OCR processing failed. Check the backend terminal.",
        }), 500


@app.errorhandler(413)
def file_too_large(_error):
    return jsonify({
        "status": "error",
        "message": "File is too large. Maximum upload size is 10 MB.",
    }), 413


if __name__ == "__main__":
    # Debug mode is useful locally only. Do not expose this development server
    # to the public internet.
    app.run(
        debug=True,
        host="127.0.0.1",
        port=5000,
    )
