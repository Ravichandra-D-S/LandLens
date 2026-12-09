import { useCallback, useEffect, useRef, useState } from 'react'
import {
  saveLandRecord,
  updateLandRecordStatus,
  uploadLandRecordImage,
} from '../services/api'
import {
  type EditableFields,
  type LandRecord,
  type ValidationResult,
  editableFieldsFromOCR,
  editableFieldsFromRecord,
  mapApiRecord,
  toApiEditableFields,
} from '../types/landRecord'
import {
  type WorkflowStepNumber,
  validateUploadFile,
} from '../utils/ocrWorkflow'
import { validateEditableFields } from '../utils/recordsFilter'

type UseOcrWorkflowOptions = {
  onRecordCreated: (record: LandRecord) => void
  onRecordUpdated: (record: LandRecord) => void
  onNotify: (
    type: 'success' | 'warning' | 'error' | 'info',
    title: string,
    message?: string
  ) => void
}

function createCameraFileName(): string {
  return `land-record-camera-${Date.now()}.jpg`
}

export function useOcrWorkflow({
  onRecordCreated,
  onRecordUpdated,
  onNotify,
}: UseOcrWorkflowOptions) {
  const [step, setStep] = useState<WorkflowStepNumber>(1)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [ocrText, setOcrText] = useState('')
  const [autoFields, setAutoFields] = useState<EditableFields | null>(null)
  const [draftFields, setDraftFields] = useState<EditableFields | null>(null)
  const [validation, setValidation] = useState<ValidationResult | null>(null)
  const [savedRecord, setSavedRecord] = useState<LandRecord | null>(null)

  const [isProcessing, setIsProcessing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [ocrError, setOcrError] = useState('')
  const [saveError, setSaveError] = useState('')

  const previewUrlRef = useRef<string | null>(null)
  const isSubmittingRef = useRef(false)

  const revokePreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      revokePreview()
    }
  }, [revokePreview])

  const resetWorkflow = useCallback(() => {
    revokePreview()
    setStep(1)
    setSelectedFile(null)
    setPreviewUrl(null)
    setOcrText('')
    setAutoFields(null)
    setDraftFields(null)
    setValidation(null)
    setSavedRecord(null)
    setIsProcessing(false)
    setIsSaving(false)
    setOcrError('')
    setSaveError('')
    isSubmittingRef.current = false
  }, [revokePreview])

  const selectFile = useCallback(
    (file: File): boolean => {
      const error = validateUploadFile(file)
      revokePreview()

      setSelectedFile(file)
      setOcrText('')
      setAutoFields(null)
      setDraftFields(null)
      setValidation(null)
      setSavedRecord(null)
      setSaveError('')

      if (error) {
        setPreviewUrl(null)
        setOcrError(error)
        setStep(1)
        onNotify('error', 'Unsupported or invalid file', error)
        return false
      }

      const nextUrl = URL.createObjectURL(file)
      previewUrlRef.current = nextUrl
      setPreviewUrl(nextUrl)
      setOcrError('')
      setStep(1)
      return true
    },
    [onNotify, revokePreview]
  )

  const runOcr = useCallback(
    async (fileOverride?: File) => {
      const targetFile = fileOverride ?? selectedFile
      if (!targetFile || isProcessing) return

      const fileError = validateUploadFile(targetFile)
      if (fileError) {
        setOcrError(fileError)
        setStep(1)
        return
      }

      setOcrError('')
      setSaveError('')
      setSavedRecord(null)
      setIsProcessing(true)
      setStep(2)

      try {
        setStep(3)
        const result = await uploadLandRecordImage(targetFile)
        const extracted = editableFieldsFromOCR(result.fields)
        const nextValidation = validateEditableFields(extracted)

        setOcrText(result.text || '')
        setAutoFields(extracted)
        setDraftFields(extracted)
        setValidation(result.validation || nextValidation)
        setStep(5)

        onNotify(
          'success',
          'OCR extraction complete',
          'Review the extracted fields before saving.'
        )
      } catch (error) {
        const msg =
          error instanceof Error
            ? error.message
            : 'OCR processing failed. Please try again.'
        setOcrError(msg)
        setStep(3)
        onNotify('error', 'OCR processing failed', msg)
      } finally {
        setIsProcessing(false)
      }
    },
    [isProcessing, onNotify, selectedFile]
  )

  const updateDraftField = useCallback(
    (field: keyof EditableFields, value: string) => {
      setDraftFields((prev) => {
        if (!prev) return prev
        const next = { ...prev, [field]: value }
        setValidation(validateEditableFields(next))
        return next
      })
      setSaveError('')
    },
    []
  )

  const resetFieldToOcr = useCallback(
    (field: keyof EditableFields) => {
      if (!autoFields) return
      updateDraftField(field, autoFields[field])
    },
    [autoFields, updateDraftField]
  )

  const saveNewRecord = useCallback(async () => {
    if (!draftFields || isSubmittingRef.current || savedRecord) {
      return null
    }

    isSubmittingRef.current = true
    setIsSaving(true)
    setSaveError('')
    setStep(6)

    try {
      const apiPayload = toApiEditableFields(draftFields)
      const created = await saveLandRecord({
        ...apiPayload,
        owner_name: apiPayload.owner_name || 'Not detected',
        survey_number: apiPayload.survey_number || 'Not detected',
        village: apiPayload.village || 'Not detected',
        district: apiPayload.district || 'Not detected',
        status: 'Needs Review',
        file_name: selectedFile?.name || 'uploaded-document',
        ocr_text: ocrText,
      })

      const mapped = mapApiRecord(created)
      setSavedRecord(mapped)
      onRecordCreated(mapped)
      onNotify(
        'success',
        'Record saved as Needs Review',
        `${mapped.recordCode} stored in Supabase.`
      )
      return mapped
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Failed to save record to database.'
      setSaveError(msg)
      setStep(5)
      onNotify('error', 'Save failed', msg)
      return null
    } finally {
      isSubmittingRef.current = false
      setIsSaving(false)
    }
  }, [
    draftFields,
    ocrText,
    onNotify,
    onRecordCreated,
    savedRecord,
    selectedFile,
  ])

  const updateSavedRecordFields = useCallback(async () => {
    if (!savedRecord || !draftFields || isSubmittingRef.current) {
      return null
    }

    isSubmittingRef.current = true
    setIsSaving(true)
    setSaveError('')

    try {
      const apiPayload = toApiEditableFields(draftFields)
      const updated = await updateLandRecordStatus(
        savedRecord.id,
        savedRecord.status,
        {
          ...apiPayload,
          owner_name: apiPayload.owner_name || 'Not detected',
          survey_number: apiPayload.survey_number || 'Not detected',
          village: apiPayload.village || 'Not detected',
          district: apiPayload.district || 'Not detected',
        }
      )

      const mapped = mapApiRecord(updated)
      setSavedRecord(mapped)
      onRecordUpdated(mapped)
      onNotify(
        'success',
        'Changes saved',
        `Updated ${mapped.recordCode} in Supabase.`
      )
      return mapped
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Failed to save field updates.'
      setSaveError(msg)
      onNotify('error', 'Update failed', msg)
      return null
    } finally {
      isSubmittingRef.current = false
      setIsSaving(false)
    }
  }, [draftFields, onNotify, onRecordUpdated, savedRecord])

  const loadExistingRecordIntoOcr = useCallback(
    (record: LandRecord) => {
      revokePreview()
      const fields = editableFieldsFromRecord(record)
      setSelectedFile(null)
      setPreviewUrl(null)
      setOcrText(record.ocrText || '')
      setAutoFields(fields)
      setDraftFields(fields)
      setValidation(validateEditableFields(fields))
      setSavedRecord(record)
      setOcrError('')
      setSaveError('')
      setIsProcessing(false)
      setIsSaving(false)
      setStep(6)
    },
    [revokePreview]
  )

  return {
    step,
    selectedFile,
    previewUrl,
    ocrText,
    autoFields,
    draftFields,
    validation,
    savedRecord,
    isProcessing,
    isSaving,
    ocrError,
    saveError,
    createCameraFileName,
    resetWorkflow,
    selectFile,
    runOcr,
    updateDraftField,
    resetFieldToOcr,
    saveNewRecord,
    updateSavedRecordFields,
    loadExistingRecordIntoOcr,
  }
}
