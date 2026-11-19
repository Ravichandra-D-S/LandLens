import uuid
import os
from dotenv import load_dotenv
from supabase import create_client
from flask import Flask, jsonify, request
from flask_cors import CORS
import pytesseract
from PIL import Image
import fitz
import io


# Tell pytesseract exactly where Tesseract is installed
pytesseract.pytesseract.tesseract_cmd = (
    r"D:\Program Files\Tesseract-OCR\tesseract.exe"
)


def extract_value_from_line(lines, index):
    """
    Extract a value from the same line after ':'.
    If no value exists after ':', try the next line.
    """

    line = lines[index]

    if ":" in line:
        value = line.split(":", 1)[1].strip()

        if value:
            return value

        if index + 1 < len(lines):
            return lines[index + 1].strip()

    return None


def extract_land_fields(text):
    fields = {
        "owner_name": None,
        "survey_number": None,
        "village": None,
        "district": None
    }

    lines = [
        line.strip()
        for line in text.splitlines()
        if line.strip()
    ]

    for index, line in enumerate(lines):
        lower_line = line.lower()

        # Owner Name
        if "owner" in lower_line or "ಮಾಲೀಕರ ಹೆಸರು" in line:
            fields["owner_name"] = extract_value_from_line(
                lines,
                index
            )

        # Survey Number
        elif "survey" in lower_line or "ಸರ್ವೆ" in line:
            fields["survey_number"] = extract_value_from_line(
                lines,
                index
            )

        # Village
        elif "village" in lower_line or "ಗ್ರಾಮ" in line:
            fields["village"] = extract_value_from_line(
                lines,
                index
            )

        # District
        elif "district" in lower_line or "ಜಿಲ್ಲೆ" in line:
            fields["district"] = extract_value_from_line(
                lines,
                index
            )

    return fields


def validate_land_fields(fields):
    required_fields = {
        "owner_name": "Owner Name",
        "survey_number": "Survey Number",
        "village": "Village",
        "district": "District"
    }

    missing_fields = []

    for key, label in required_fields.items():
        value = fields.get(key)

        if not value or not value.strip():
            missing_fields.append(label)

    if missing_fields:
        return {
            "status": "incomplete",
            "is_valid": False,
            "message": "Some required fields could not be detected.",
            "missing_fields": missing_fields
        }

    return {
        "status": "valid",
        "is_valid": True,
        "message": "All required land-record fields were detected.",
        "missing_fields": []
    }


def perform_ocr(image):
    """
    Run Tesseract OCR on a PIL image.
    Supports English and Kannada.
    """

    return pytesseract.image_to_string(
        image,
        lang="eng+kan"
    )


def process_pdf(pdf_bytes):
    """
    Convert each PDF page into an image and run OCR.
    """

    pdf_document = fitz.open(
        stream=pdf_bytes,
        filetype="pdf"
    )

    all_text = []

    try:
        for page in pdf_document:
            # Render PDF page at approximately 200 DPI
            matrix = fitz.Matrix(2, 2)

            pixmap = page.get_pixmap(
                matrix=matrix,
                alpha=False
            )

            image_bytes = pixmap.tobytes("png")

            image = Image.open(
                io.BytesIO(image_bytes)
            )

            page_text = perform_ocr(image)

            if page_text.strip():
                all_text.append(page_text)

    finally:
        pdf_document.close()

    return "\n".join(all_text)


app = Flask(__name__)
CORS(app)

# Load environment variables from backend/.env
load_dotenv(
    os.path.join(os.path.dirname(__file__), ".env")
)

# Connect to Supabase
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_ROLE_KEY = os.getenv(
    "SUPABASE_SERVICE_ROLE_KEY"
)

supabase = None

if SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY:
    supabase = create_client(
        SUPABASE_URL,
        SUPABASE_SERVICE_ROLE_KEY
    )


@app.route("/api/db-health", methods=["GET"])
def db_health():
    if supabase is None:
        return jsonify({
            "status": "error",
            "message": "Supabase environment variables are missing"
        }), 500

    try:
        supabase.table("land_records").select("id").limit(1).execute()

        return jsonify({
            "status": "success",
            "message": "Supabase database connection successful"
        })

    except Exception:
        app.logger.exception("Supabase connection test failed")

        return jsonify({
            "status": "error",
            "message": "Database connection failed. Check backend logs."
        }), 500


@app.route("/api/records", methods=["GET"])
def get_records():
    if supabase is None:
        return jsonify({
            "status": "error",
            "message": "Supabase is not configured"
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
            "records": response.data
        })

    except Exception:
        app.logger.exception("Failed to retrieve land records")

        return jsonify({
            "status": "error",
            "message": "Could not retrieve land records"
        }), 500


@app.route("/api/records", methods=["POST"])
def save_record():
    if supabase is None:
        return jsonify({
            "status": "error",
            "message": "Supabase is not configured"
        }), 500

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "status": "error",
            "message": "A JSON record is required"
        }), 400

    allowed_statuses = {
        "Verified",
        "Needs Review",
        "Processing"
    }

    record = {
        "record_code": f"LL-{uuid.uuid4().hex[:10].upper()}",
        "owner_name": str(data.get("owner_name") or "").strip(),
        "survey_number": str(data.get("survey_number") or "").strip(),
        "village": str(data.get("village") or "").strip(),
        "district": str(data.get("district") or "").strip(),
        "status": data.get("status", "Needs Review"),
        "file_name": str(data.get("file_name") or "").strip(),
        "ocr_text": str(data.get("ocr_text") or "")
    }

    if record["status"] not in allowed_statuses:
        return jsonify({
            "status": "error",
            "message": "Invalid record status"
        }), 400

    try:
        response = (
            supabase.table("land_records")
            .insert(record)
            .execute()
        )

        return jsonify({
            "status": "success",
            "record": response.data[0]
        }), 201

    except Exception:
        app.logger.exception("Failed to save land record")

        return jsonify({
            "status": "error",
            "message": "Could not save land record"
        }), 500




@app.route("/api/records/<string:record_id>", methods=["PATCH"])
def update_record_status(record_id):
    if supabase is None:
        return jsonify({
            "status": "error",
            "message": "Supabase is not configured"
        }), 500

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "status": "error",
            "message": "A JSON request is required"
        }), 400

    allowed_statuses = {
        "Verified",
        "Needs Review",
        "Processing"
    }

    allowed_fields = {
        "owner_name",
        "survey_number",
        "village",
        "district"
    }

    updates = {}

    # Update status when supplied
    if "status" in data:
        if data["status"] not in allowed_statuses:
            return jsonify({
                "status": "error",
                "message": "Invalid record status"
            }), 400

        updates["status"] = data["status"]

    # Update editable record fields when supplied
    for field in allowed_fields:
        if field in data:
            value = data[field]

            if not isinstance(value, str) or not value.strip():
                return jsonify({
                    "status": "error",
                    "message": f"{field} must be a non-empty string"
                }), 400

            updates[field] = value.strip()

    if not updates:
        return jsonify({
            "status": "error",
            "message": "No valid fields provided for update"
        }), 400

    try:
        response = (
            supabase.table("land_records")
            .update(updates)
            .eq("id", record_id)
            .execute()
        )

        if not response.data:
            return jsonify({
                "status": "error",
                "message": "Land record not found"
            }), 404

        return jsonify({
            "status": "success",
            "record": response.data[0]
        })

    except Exception:
        app.logger.exception("Failed to update land record")

        return jsonify({
            "status": "error",
            "message": "Could not update land record"
        }), 500


    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "status": "error",
            "message": "A JSON request is required"
        }), 400

    new_status = data.get("status")
    allowed_statuses = {
        "Verified",
        "Needs Review",
        "Processing"
    }

    if new_status not in allowed_statuses:
        return jsonify({
            "status": "error",
            "message": "Invalid record status"
        }), 400

    try:
        response = (
            supabase.table("land_records")
            .update({"status": new_status})
            .eq("id", record_id)
            .execute()
        )

        if not response.data:
            return jsonify({
                "status": "error",
                "message": "Land record not found"
            }), 404

        return jsonify({
            "status": "success",
            "record": response.data[0]
        })

    except Exception:
        app.logger.exception("Failed to update land record status")

        return jsonify({
            "status": "error",
            "message": "Could not update land record status"
        }), 500

@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "message": "LandLens backend is running successfully",
        "status": "success"
    })


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "healthy",
        "service": "LandLens API"
    })


@app.route("/api/ocr", methods=["POST"])
def ocr():

    if "image" not in request.files:
        return jsonify({
            "status": "error",
            "message": "No file uploaded"
        }), 400

    file = request.files["image"]

    if file.filename == "":
        return jsonify({
            "status": "error",
            "message": "No file selected"
        }), 400

    filename = file.filename.lower()

    try:

        # --------------------------------------------------
        # PDF OCR
        # --------------------------------------------------

        if filename.endswith(".pdf"):

            pdf_bytes = file.read()

            if not pdf_bytes:
                return jsonify({
                    "status": "error",
                    "message": "The PDF file is empty"
                }), 400

            text = process_pdf(pdf_bytes)

        # --------------------------------------------------
        # IMAGE OCR
        # --------------------------------------------------

        else:

            image = Image.open(file.stream)

            text = perform_ocr(image)

        # --------------------------------------------------
        # Extract fields
        # --------------------------------------------------

        fields = extract_land_fields(text)

        # --------------------------------------------------
        # Validate fields
        # --------------------------------------------------

        validation = validate_land_fields(fields)

        # --------------------------------------------------
        # Response
        # --------------------------------------------------

        return jsonify({
            "status": "success",
            "text": text,
            "fields": fields,
            "validation": validation
        })

    except Exception as e:

        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500


if __name__ == "__main__":
    app.run(
        debug=True,
        host="127.0.0.1",
        port=5000
    )