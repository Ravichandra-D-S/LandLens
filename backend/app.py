import io
import os
import uuid
from datetime import date, datetime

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


import re


def extract_value_from_line(lines, index, label_pattern=None):
    """Extract a value after a label, with or without a colon."""
    line = lines[index].strip()

    if not line:
        return None

    # First, handle colon-separated values.
    if ":" in line:
        value = line.split(":", 1)[1].strip()
        if value:
            return value

    # Handle labels without a colon.
    if label_pattern:
        match = re.search(
            rf"^\s*(?:{label_pattern})\s*:?\s*(.*?)\s*$",
            line,
            flags=re.IGNORECASE
        )

        if match:
            value = match.group(1).strip()
            if value:
                return value

    # If the label is alone on the line, read the next non-empty line.
    if index + 1 < len(lines):
        next_line = lines[index + 1].strip()

        if next_line and not re.match(r"^[A-Za-z]+\s*:", next_line):
            return next_line

    return None

from datetime import datetime


def normalize_document_date(value):
    if not value:
        return None

    value = value.strip()

    formats = [
        "%Y-%m-%d",
        "%d/%m/%Y",
        "%d-%m-%Y",
        "%d.%m.%Y",
        "%B %d, %Y",
        "%B %d %Y",
        "%b %d, %Y",
        "%b %d %Y",
    ]

    for date_format in formats:
        try:
            parsed_date = datetime.strptime(value, date_format)
            return parsed_date.strftime("%Y-%m-%d")
        except ValueError:
            continue

    return value
def extract_land_fields(text):
    """Extract LandLens-supported fields from common RTC/Pahani OCR layouts.

    Handles both label:value documents and paired two-column RTC headings where
    OCR emits a heading row followed by a values row.
    """
    fields = {
        "owner_name": None,
        "survey_number": None,
        "village": None,
        "district": None,
        "taluk": None,
        "hobli": None,
        "area": None,
        "area_unit": None,
        "document_type": None,
        "document_date": None,
        "latitude": None,
        "longitude": None,
    }

    if not text:
        return fields

    lines = [line.strip() for line in text.splitlines() if line.strip()]
    normalized_lines = [re.sub(r"\s+", " ", line).strip() for line in lines]

    # Infer document type from the title, when present.
    title_match = re.search(r"\b(RTC|PAHANI)\b", text, flags=re.IGNORECASE)
    if title_match:
        fields["document_type"] = title_match.group(1).upper()

    def find_heading_value(heading_pattern, value_pattern=None):
        """Return the next line's values after a matching heading row."""
        for i, line in enumerate(normalized_lines):
            if re.search(heading_pattern, line, flags=re.IGNORECASE):
                if i + 1 < len(normalized_lines):
                    value_line = normalized_lines[i + 1]
                    if value_pattern:
                        match = re.search(value_pattern, value_line, flags=re.IGNORECASE)
                        if match:
                            return match.group(1).strip()
                    return value_line
        return None

    # Paired-column RTC/Pahani layout. Values are split by field-specific
    # shapes, rather than assuming the next line is a single field's value.
    owner_row = find_heading_value(r"OWNER\s*NAME\s+SURNOC\s*NUMBER")
    if owner_row:
        match = re.match(r"^(.*?)\s+\d+\s*$", owner_row)
        if match:
            fields["owner_name"] = match.group(1).strip()
        else:
            fields["owner_name"] = owner_row.strip()

    # OCR may separate "SURVEY NUMBER" and "RECORD YEAR" onto two
    # heading lines; scan a few following lines for the first numeric value.
    for i, line in enumerate(normalized_lines):
        if re.search(r"SURVEY\s*NUMBER", line, flags=re.IGNORECASE):
            for candidate in normalized_lines[i + 1:i + 4]:
                if re.search(r"RECORD\s*YEAR", candidate, flags=re.IGNORECASE):
                    continue
                match = re.match(r"^([0-9]+(?:/[0-9A-Za-z-]+)?)\b", candidate)
                if match:
                    fields["survey_number"] = match.group(1).strip()
                    break
            if fields["survey_number"]:
                break

    village_row = find_heading_value(r"VILLAGE\s+KHATA\s*NUMBER")
    if village_row:
        match = re.match(r"^(.*?)\s+\d+\s*$", village_row)
        if match:
            fields["village"] = match.group(1).strip()

    district_row = find_heading_value(r"DISTRICT\s+LAND\s*CLASSIFICATION")
    if district_row:
        # In this sample RTC layout, district is the first word.
        fields["district"] = district_row.split(maxsplit=1)[0].strip()

    taluk_row = find_heading_value(r"TALUK\s+ CROP\s*DETAILS|TALUK\s+CROP\s*DETAILS")
    if taluk_row:
        fields["taluk"] = taluk_row.split(maxsplit=1)[0].strip()

    hobli_row = find_heading_value(r"HOBLI\s+WATER\s*SOURCE")
    if hobli_row:
        fields["hobli"] = hobli_row.split(maxsplit=1)[0].strip()

    # Land extent may share the value row with Father's Name in a two-column
    # layout, e.g. "Shankarappa Angadi 6 Acres and 10 Guntas".
    extent_value = None
    for i, line in enumerate(normalized_lines):
        if re.search(r"LAND\s*EXTENT", line, flags=re.IGNORECASE):
            if i + 1 < len(normalized_lines):
                value_line = normalized_lines[i + 1]
                extent_match = re.search(
                    r"\d+(?:\.\d+)?\s*(?:Acres?|Guntas?|Hectares?)(?:\s*(?:and|,|&)\s*\d+(?:\.\d+)?\s*(?:Acres?|Guntas?))*",
                    value_line,
                    flags=re.IGNORECASE,
                )
                if extent_match:
                    extent_value = extent_match.group(0).strip()
                else:
                    extent_value = value_line.strip()
            break
    if extent_value:
        fields["area"] = extent_value
        unit_match = re.search(r"\b(Acres?|Guntas?|Hectares?)\b", extent_value, flags=re.IGNORECASE)
        if unit_match:
            fields["area_unit"] = unit_match.group(1).capitalize()

    date_row = find_heading_value(r"HISSA\s*NUMBER\s+DOCUMENT\s*DATE")
    if date_row:
        # Hissa number precedes a human-readable date; capture the date portion.
        match = re.search(
            r"\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}\b",
            date_row,
            flags=re.IGNORECASE,
        )
        if match:
            fields["document_date"] = normalize_document_date(match.group(0))

    # Fallback for other document layouts: inline labels and label-on-one-line
    # followed by a value. Only fill fields not already extracted above.
    fallback_patterns = {
        "owner_name": r"Owner\s*Name|ಮಾಲೀಕರ\s*ಹೆಸರು",
        "survey_number": r"Survey\s*Number|Survey\s*No\.?|ಸರ್ವೆ\s*ಸ[ಂ೦]ಖ್ಯೆ",
        "village": r"Village|ಗ್ರಾಮ",
        "district": r"District|ಜಿಲ್ಲೆ",
        "taluk": r"Taluk|ತಾಲೂಕು",
        "hobli": r"Hobli|ಹೋಬಳಿ",
        "area": r"Land\s*Extent|Land\s*Area|Area|Extent|ವಿಸ್ತೀರ್ಣ",
        "area_unit": r"Area\s*Unit|Unit",
        "document_date": r"Document\s*Date",
        "latitude": r"Latitude|Lat",
        "longitude": r"Longitude|Long",
    }

    for field_name, label_pattern in fallback_patterns.items():
        if fields[field_name] is not None:
            continue

        for i, line in enumerate(normalized_lines):
            match = re.search(
                rf"^\s*(?:{label_pattern})\s*:?\s*(.*?)\s*$",
                line,
                flags=re.IGNORECASE,
            )
            if not match:
                continue

            value = match.group(1).strip()
            if not value and i + 1 < len(normalized_lines):
                next_line = normalized_lines[i + 1]
                # Don't mistakenly assign another heading as a field value.
                if not re.search(
                    r"\b(OWNER\s*NAME|SURVEY\s*NUMBER|VILLAGE|DISTRICT|TALUK|HOBLI|DOCUMENT\s*DATE|LAND\s*EXTENT)\b",
                    next_line,
                    flags=re.IGNORECASE,
                ):
                    value = next_line

            if value:
                if field_name == "document_date":
                    value = normalize_document_date(value)
                fields[field_name] = value
                break

    if fields["document_date"]:
        fields["document_date"] = normalize_document_date(fields["document_date"])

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


class PDFProcessingUnavailable(Exception):
    """Raised when the PDF rendering dependency cannot be loaded."""


def process_pdf(pdf_bytes):
    """Render each PDF page and run OCR over the rendered image."""
    try:
        import fitz
    except Exception as error:
        raise PDFProcessingUnavailable(
            "PDF OCR is temporarily unavailable because Windows blocked "
            "the PyMuPDF component. Image OCR and the rest of LandLens "
            "can still run. Ask your system administrator to allow the "
            "installed PyMuPDF native module."
        ) from error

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

    except PDFProcessingUnavailable as error:
        return jsonify({
            "status": "error",
            "message": str(error),
        }), 503
    except UnidentifiedImageError:
        return jsonify({
            "status": "error",
            "message": "The uploaded file is not a valid supported image.",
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
