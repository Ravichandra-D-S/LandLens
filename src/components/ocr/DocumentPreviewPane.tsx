import { useState } from 'react'
import {
  FileText,
  Maximize2,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { formatFileSize, isPdfFile } from '../../utils/ocrWorkflow'

type DocumentPreviewPaneProps = {
  file: File | null
  previewUrl: string | null
  fileName: string
  recordCode?: string
}

export default function DocumentPreviewPane({
  file,
  previewUrl,
  fileName,
  recordCode,
}: DocumentPreviewPaneProps) {
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)

  const pdf = isPdfFile(file, fileName)
  const displayName = file?.name || fileName || 'No document selected'

  const zoomOut = () => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))
  const zoomIn = () => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))
  const resetView = () => {
    setZoom(1)
    setRotation(0)
  }

  return (
    <section className="ll-card ocr-preview-card" aria-label="Original document preview">
      <div className="ocr-pane-header">
        <div>
          <span className="ocr-pane-kicker">SOURCE DOCUMENT</span>
          <h2>Document Preview</h2>
        </div>

        {previewUrl && !pdf && (
          <div className="ocr-zoom-controls" aria-label="Preview zoom controls">
            <button
              type="button"
              className="ocr-tool-btn"
              onClick={zoomOut}
              disabled={zoom <= 0.5}
              title="Zoom out"
              aria-label="Zoom out"
            >
              <ZoomOut size={15} />
            </button>

            <span className="ocr-zoom-readout ll-tabular">
              {Math.round(zoom * 100)}%
            </span>

            <button
              type="button"
              className="ocr-tool-btn"
              onClick={zoomIn}
              disabled={zoom >= 2.5}
              title="Zoom in"
              aria-label="Zoom in"
            >
              <ZoomIn size={15} />
            </button>

            <button
              type="button"
              className="ocr-tool-btn"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              title="Rotate 90 degrees"
              aria-label="Rotate 90 degrees"
            >
              <RotateCw size={15} />
            </button>

            <button
              type="button"
              className="ocr-tool-btn"
              onClick={resetView}
              title="Reset view"
              aria-label="Reset preview zoom and rotation"
            >
              <Maximize2 size={14} />
            </button>
          </div>
        )}
      </div>

      <div className="ocr-preview-stage">
        {!previewUrl ? (
          <div className="ocr-preview-placeholder">
            <div className="ocr-preview-placeholder-icon">
              <FileText size={26} />
            </div>
            <strong>
              {fileName
                ? 'Original file preview unavailable'
                : 'No document preview'}
            </strong>
            <p>
              {fileName
                ? `Saved records store file metadata (${fileName}) and extracted OCR text in Supabase, not the raw image binary.`
                : 'Select or capture a land-record image or PDF to inspect it side-by-side with OCR results.'}
            </p>
          </div>
        ) : pdf ? (
          <div className="ocr-pdf-frame-wrap">
            <iframe
              title={`Preview of ${displayName}`}
              src={previewUrl}
              className="ocr-pdf-frame"
            />
          </div>
        ) : (
          <div className="ocr-image-viewport">
            <img
              src={previewUrl}
              alt={`Uploaded land document ${displayName}`}
              className="ocr-preview-image"
              style={{
                transform: `scale(${zoom}) rotate(${rotation}deg)`,
              }}
            />
          </div>
        )}
      </div>

      <div className="ocr-doc-meta-strip">
        <div>
          <span>File Name</span>
          <strong title={displayName}>{displayName}</strong>
        </div>

        <div>
          <span>File Size</span>
          <strong className="ll-tabular">
            {file ? formatFileSize(file.size) : 'Stored in DB'}
          </strong>
        </div>

        <div>
          <span>Format</span>
          <strong>
            {file
              ? file.type || (pdf ? 'PDF' : 'Image')
              : pdf
                ? 'PDF Document'
                : 'Image Document'}
          </strong>
        </div>

        {recordCode && (
          <div>
            <span>Record ID</span>
            <strong className="ll-mono">{recordCode}</strong>
          </div>
        )}
      </div>
    </section>
  )
}
