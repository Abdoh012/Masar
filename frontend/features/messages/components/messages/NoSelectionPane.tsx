import { NO_SELECTION_COPY } from "./constants";

/**
 * NoSelectionPane - Server leaf for the unselected state.
 * Shows the approved copy: 'Select a conversation' + 'Conversations stay open
 * after a training ends.' Rendered as the main pane when no conversation is
 * selected on the index route (lg+ only — below lg the list takes the screen).
 */
export function NoSelectionPane() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
      <h1 className="text-lg font-semibold text-primary-text">
        {NO_SELECTION_COPY.title}
      </h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        {NO_SELECTION_COPY.description}
      </p>
    </div>
  );
}
