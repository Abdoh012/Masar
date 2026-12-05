import { showSuccess, showError } from "@/shared/lib/notifications";
import { useActionState, useEffect } from "react";
import { ActionState, initialActionState } from "@/types/server-action";

export function useFormFeedBack<T = unknown>(
  action: (
    prevState: ActionState<T> | null,
    formData: FormData,
  ) => Promise<ActionState<T> | undefined>,
  initialState: ActionState<T> | null,
) {
  // Provide a default initial state if null is passed (for backward compatibility)
  const effectiveInitialState = (initialState ?? initialActionState) as ActionState<T>;

  // Wrap the action to match useActionState's expected signature:
  // - prevState is never null at runtime (useActionState passes the previous state)
  // - return value is never undefined (actions that redirect throw instead)
  const wrappedAction = async (
    prevState: ActionState<T>,
    formData: FormData,
  ): Promise<ActionState<T>> => {
    const result = await action(prevState, formData);
    return result ?? effectiveInitialState;
  };

  const [state, formAction, isPending] = useActionState<ActionState<T>, FormData>(
    wrappedAction,
    effectiveInitialState,
  );

  // Handle form feedback
  useEffect(() => {
    // Skip the untouched initial state (an ActionState with nothing to report)
    // so no toast fires on first mount — only after a real submission.
    const hasFeedback =
      Boolean(state.success) ||
      Boolean(state.message) ||
      Boolean(state.error) ||
      (state.fieldErrors != null && Object.keys(state.fieldErrors).length > 0);
    if (!hasFeedback) return;

    if (!state.success) {
      if (state.fieldErrors) {
        for (const errors of Object.values(state.fieldErrors)) {
          // The backend reports field errors as either a single message string
          // ({ field: "message" }) or a list ({ field: ["message", ...] }).
          // Normalize both into a string[] so a lone string isn't iterated
          // character-by-character (which produced one-letter toasts).
          const list = Array.isArray(errors) ? errors : [errors];
          for (const error of list) {
            showError(error || "Something went wrong!");
          }
        }
        return;
      }

      showError(state.message || state.error || "Something went wrong!");
    } else {
      showSuccess(state.message || "Operation completed successfully!");
    }
  }, [state]);

  return { formAction, state, isPending };
}
