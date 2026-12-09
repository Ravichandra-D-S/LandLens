import { useRef, useState } from 'react'
import { uploadLandRecordImage } from './services/api'
import Dashboard from './components/Dashboard'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react'
import './App.css'

type Page = 'home' | 'login' | 'dashboard'

type LandRecordFields = {
  owner_name: string | null
  survey_number: string | null
  village: string | null
  district: string | null
}

type ValidationResult = {
  status: string
  is_valid: boolean
  message: string
  missing_fields: string[]
}

const MAX_FILE_SIZE = 10 * 1024 * 1024

function App() {
  const [page, setPage] = useState<Page>('home')

  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [ocrText, setOcrText] = useState('')
  const [ocrFields, setOcrFields] =
    useState<LandRecordFields | null>(null)
  const [validation, setValidation] =
    useState<ValidationResult | null>(null)

  const [ocrLoading, setOcrLoading] = useState(false)
  const [ocrError, setOcrError] = useState('')
  const [loginMessage, setLoginMessage] = useState('')

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const resetOCRResult = () => {
    setSelectedFile(null)
    setOcrText('')
    setOcrFields(null)
    setValidation(null)
    setOcrError('')

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const validateFile = (file: File) => {
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/jpg',
      'image/webp',
      'image/bmp',
      'image/tiff',
    ]

    if (!allowedTypes.includes(file.type)) {
      return 'Please upload a JPG, PNG, WEBP, BMP, or TIFF image.'
    }

    if (file.size > MAX_FILE_SIZE) {
      return 'File size must be 10 MB or less.'
    }

    return null
  }

  const handleOCRUpload = async (file: File) => {
    const fileError = validateFile(file)

    if (fileError) {
      setSelectedFile(file)
      setOcrError(fileError)
      setOcrText('')
      setOcrFields(null)
      setValidation(null)
      return
    }

    setSelectedFile(file)
    setOcrText('')
    setOcrFields(null)
    setValidation(null)
    setOcrError('')
    setOcrLoading(true)

    try {
      const result = await uploadLandRecordImage(file)

      setOcrText(result.text || '')
      setOcrFields(result.fields || null)
      setValidation(result.validation || null)
    } catch (error) {
      setOcrError(
        error instanceof Error
          ? error.message
          : 'OCR processing failed. Please try again.'
      )
    } finally {
      setOcrLoading(false)
    }
  }

  const handleFileChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]

    if (file) {
      void handleOCRUpload(file)
    }
  }

  const handleLogin = (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()
    setLoginMessage(
      'Demo login successful. Authentication will be connected later.'
    )

    window.setTimeout(() => {
      setPage('dashboard')
    }, 700)
  }

  const openDashboard = () => {
    setPage('dashboard')
  }

  if (page === 'dashboard') {
    return <Dashboard onExitWorkspace={() => setPage('home')} />
  }

  if (page === 'login') {
    return (
      <div className="login-page">
        <div className="login-card">
          <button
            type="button"
            className="back-button"
            onClick={() => {
              setLoginMessage('')
              setPage('home')
            }}
          >
            ← Back to LandLens
          </button>

          <div className="login-logo">
            <span className="logo-icon">L</span>
            <span>LandLens</span>
          </div>

          <h1>Welcome back</h1>

          <p className="login-subtitle">
            Sign in to manage and validate your land records.
          </p>

          <form onSubmit={handleLogin}>
            <label htmlFor="email">
              Email address
            </label>

            <input
              id="email"
              type="email"
              placeholder="Enter your email"
              autoComplete="email"
              required
            />

            <label htmlFor="password">
              Password
            </label>

            <input
              id="password"
              type="password"
              placeholder="Enter your password"
              autoComplete="current-password"
              required
            />

            <button
              type="submit"
              className="primary-btn login-submit"
            >
              Sign In
              <ArrowRight size={17} />
            </button>
          </form>

          {loginMessage && (
            <div className="login-success-message">
              <CheckCircle2 size={17} />
              <span>{loginMessage}</span>
            </div>
          )}

          <p className="login-note">
            Demo authentication is currently enabled. Real
            authentication can be connected in the database stage.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <header className="navbar">
        <button
          type="button"
          className="logo logo-button"
          onClick={() => setPage('home')}
          aria-label="Go to LandLens home"
        >
          <span className="logo-icon">L</span>
          <span>LandLens</span>
        </button>

        <nav
          className="nav-links"
          aria-label="Main navigation"
        >
          <a href="#features">
            Features
          </a>

          <a href="#about">
            About
          </a>

          <button
            type="button"
            className="login-btn"
            onClick={() => setPage('login')}
          >
            Login
          </button>

          <button
            type="button"
            className="get-started-btn"
            onClick={openDashboard}
          >
            Get Started
          </button>
        </nav>
      </header>

      <main>
        <section className="hero">
          <div className="hero-content">
            <span className="badge">
              Intelligent Land Record Management
            </span>

            <h1>
              Transforming Land Records
              <span>Into Digital Intelligence</span>
            </h1>

            <p>
              Digitize scanned land records, extract important
              information using OCR, and validate the extracted
              data through one simple workflow.
            </p>

            <div className="hero-buttons">
              <button
                type="button"
                className="primary-btn"
                onClick={openDashboard}
              >
                Open Dashboard
                <ArrowRight size={17} />
              </button>

              <a
                href="#features"
                className="secondary-btn"
              >
                Explore Features
              </a>
            </div>

            <div className="ocr-upload">
              <div className="upload-heading">
                <div>
                  <span className="section-label">
                    TRY OCR
                  </span>

                  <h2>
                    Process a land record
                  </h2>

                  <p>
                    Upload a scanned image and see the extracted
                    information instantly.
                  </p>
                </div>

                {(selectedFile ||
                  ocrText ||
                  ocrFields ||
                  validation ||
                  ocrError) && (
                  <button
                    type="button"
                    className="clear-upload-btn"
                    onClick={resetOCRResult}
                    disabled={ocrLoading}
                    aria-label="Clear OCR result"
                    title="Clear result"
                  >
                    <X size={17} />
                  </button>
                )}
              </div>

              <label
                htmlFor="land-record-upload"
                className={`upload-dropzone ${
                  ocrLoading
                    ? 'upload-dropzone-loading'
                    : ''
                }`}
              >
                <div className="upload-icon">
                  <Upload size={24} />
                </div>

                <strong>
                  {ocrLoading
                    ? 'Processing your document...'
                    : 'Choose a land-record image'}
                </strong>

                <span>
                  {ocrLoading
                    ? 'OCR is extracting information. Please wait.'
                    : 'JPG, PNG, WEBP, BMP or TIFF • Maximum 10 MB'}
                </span>

                {!ocrLoading && (
                  <span className="upload-action-text">
                    Click to browse
                  </span>
                )}
              </label>

              <input
                ref={fileInputRef}
                id="land-record-upload"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.bmp,.tif,.tiff,image/*"
                hidden
                disabled={ocrLoading}
                onChange={handleFileChange}
              />

              {selectedFile && (
                <div className="selected-file-card">
                  <FileText size={18} />

                  <div>
                    <strong>
                      {selectedFile.name}
                    </strong>

                    <span>
                      {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                    </span>
                  </div>
                </div>
              )}

              {ocrLoading && (
                <div className="ocr-progress">
                  <div className="ocr-progress-bar">
                    <span />
                  </div>

                  <p className="ocr-processing">
                    Extracting text and identifying land-record
                    fields...
                  </p>
                </div>
              )}

              {ocrError && (
                <div className="ocr-error">
                  <AlertCircle size={18} />

                  <div>
                    <strong>
                      Processing failed
                    </strong>

                    <p>{ocrError}</p>
                  </div>
                </div>
              )}

              {validation && (
                <div
                  className={`validation-result ${
                    validation.is_valid
                      ? 'validation-success'
                      : 'validation-warning'
                  }`}
                >
                  <div className="validation-icon">
                    {validation.is_valid ? (
                      <CheckCircle2 size={22} />
                    ) : (
                      <AlertCircle size={22} />
                    )}
                  </div>

                  <div>
                    <span className="validation-status">
                      {validation.is_valid
                        ? 'RECORD COMPLETE'
                        : 'RECORD INCOMPLETE'}
                    </span>

                    <h3>
                      Validation Status
                    </h3>

                    <p>
                      {validation.message}
                    </p>

                    {validation.missing_fields.length > 0 && (
                      <p className="missing-fields">
                        Missing:{' '}
                        {validation.missing_fields.join(', ')}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {ocrFields && (
                <div className="land-fields">
                  <div className="ocr-result-header">
                    <div>
                      <span className="ocr-status">
                        INFORMATION EXTRACTED
                      </span>

                      <h3>
                        Land Record Information
                      </h3>
                    </div>

                    <CheckCircle2 size={20} />
                  </div>

                  <div className="land-fields-grid">
                    <div className="land-field">
                      <span>
                        Owner Name
                      </span>

                      <strong>
                        {ocrFields.owner_name ||
                          'Not detected'}
                      </strong>
                    </div>

                    <div className="land-field">
                      <span>
                        Survey Number
                      </span>

                      <strong>
                        {ocrFields.survey_number ||
                          'Not detected'}
                      </strong>
                    </div>

                    <div className="land-field">
                      <span>
                        Village
                      </span>

                      <strong>
                        {ocrFields.village ||
                          'Not detected'}
                      </strong>
                    </div>

                    <div className="land-field">
                      <span>
                        District
                      </span>

                      <strong>
                        {ocrFields.district ||
                          'Not detected'}
                      </strong>
                    </div>
                  </div>

                  {!validation?.is_valid && (
                    <button
                      type="button"
                      className="secondary-btn result-dashboard-btn"
                      onClick={openDashboard}
                    >
                      Review in Dashboard
                      <ArrowRight size={16} />
                    </button>
                  )}
                </div>
              )}

              {ocrText && (
                <details className="ocr-result">
                  <summary className="ocr-result-header">
                    <div>
                      <span className="ocr-status">
                        OCR COMPLETE
                      </span>

                      <h3>
                        View Extracted Text
                      </h3>
                    </div>

                    <CheckCircle2 size={20} />
                  </summary>

                  <pre>{ocrText}</pre>
                </details>
              )}
            </div>

            <div className="trust-text">
              Built for smarter and more reliable land-record
              management
            </div>
          </div>

          <div className="hero-card">
            <div className="document-preview">
              <div className="document-header">
                <div className="document-logo">
                  L
                </div>

                <div>
                  <strong>
                    Land Record
                  </strong>

                  <small>
                    Digital Document
                  </small>
                </div>
              </div>

              <div className="document-line large" />
              <div className="document-line" />
              <div className="document-line" />

              <div className="record-fields">
                <div>
                  <span>
                    Owner Name
                  </span>

                  <strong>
                    Ramesh Kumar
                  </strong>
                </div>

                <div>
                  <span>
                    Survey Number
                  </span>

                  <strong>
                    125/3
                  </strong>
                </div>

                <div>
                  <span>
                    Village
                  </span>

                  <strong>
                    Pavagada
                  </strong>
                </div>

                <div>
                  <span>
                    Area
                  </span>

                  <strong>
                    2.5 Acres
                  </strong>
                </div>
              </div>

              <div className="verified">
                <CheckCircle2 size={18} />
                Record Verified
              </div>
            </div>
          </div>
        </section>

        <section
          className="features"
          id="features"
        >
          <div className="section-heading">
            <span className="section-label">
              CORE FEATURES
            </span>

            <h2>
              Everything you need to digitize land records
            </h2>

            <p>
              From document upload to validation, LandLens
              simplifies the complete record-processing workflow.
            </p>
          </div>

          <div className="feature-grid">
            <div className="feature-card">
              <div className="feature-icon">
                <FileText size={22} />
              </div>

              <h3>
                Document Digitization
              </h3>

              <p>
                Upload scanned land records and convert them
                into searchable digital information.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon">
                <Search size={22} />
              </div>

              <h3>
                Intelligent OCR
              </h3>

              <p>
                Extract important information from land-record
                documents using OCR technology.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon">
                <ShieldCheck size={22} />
              </div>

              <h3>
                Data Validation
              </h3>

              <p>
                Validate extracted fields and identify
                information that requires manual verification.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon">
                <Upload size={22} />
              </div>

              <h3>
                Digital Records
              </h3>

              <p>
                Organize extracted land information for easier
                access, tracking, and future management.
              </p>
            </div>
          </div>
        </section>

        <section
          className="about"
          id="about"
        >
          <div>
            <span className="section-label">
              ABOUT LANDLENS
            </span>

            <h2>
              Making legacy land records easier to understand
              and manage.
            </h2>
          </div>

          <p>
            LandLens is an intelligent land-record digitization
            and validation platform designed to transform
            traditional documents into structured digital
            records. It combines OCR, data extraction,
            validation, and human verification into one simple
            workflow.
          </p>
        </section>
      </main>

      <footer>
        <div className="logo">
          <span className="logo-icon">
            L
          </span>

          <span>
            LandLens
          </span>
        </div>

        <p>
          Intelligent Land Record Digitization & Validation
          System
        </p>
      </footer>
    </div>
  )
}

export default App