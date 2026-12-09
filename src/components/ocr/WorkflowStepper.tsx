import { AlertCircle, Check, Loader2 } from 'lucide-react'
import {
  WORKFLOW_STEPS,
  type WorkflowStepNumber,
} from '../../utils/ocrWorkflow'

type WorkflowStepperProps = {
  currentStep: WorkflowStepNumber
  isProcessing: boolean
  isSaved: boolean
  hasError: boolean
}

export default function WorkflowStepper({
  currentStep,
  isProcessing,
  isSaved,
  hasError,
}: WorkflowStepperProps) {
  return (
    <nav className="ocr-stepper" aria-label="Document digitization workflow">
      <ol className="ocr-stepper-list">
        {WORKFLOW_STEPS.map((item) => {
          const isCompleted =
            isSaved
              ? item.step <= 6
              : item.step < currentStep
          const isActive = !isSaved && item.step === currentStep
          const showSpinner =
            isProcessing && (item.step === 2 || item.step === 3) && isActive
          const showError = hasError && isActive

          const stateClass = showError
            ? 'is-error'
            : isCompleted
              ? 'is-done'
              : isActive
                ? 'is-active'
                : 'is-upcoming'

          return (
            <li key={item.step} className={`ocr-step ${stateClass}`}>
              <div className="ocr-step-indicator" aria-hidden="true">
                {showError ? (
                  <AlertCircle size={14} />
                ) : showSpinner ? (
                  <Loader2 size={14} className="ocr-spin" />
                ) : isCompleted ? (
                  <Check size={14} />
                ) : (
                  <span>{item.step}</span>
                )}
              </div>

              <div className="ocr-step-copy">
                <strong>{item.title}</strong>
                <span>{item.description}</span>
              </div>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
