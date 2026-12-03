import { ref } from 'vue'

/**
 * Synchronous re-entrancy guard for create / save actions.
 *
 * A `:disabled` attribute only reaches the DOM after Vue re-renders, so two
 * clicks in the same tick both dispatch before the button is disabled. Without
 * this guard the second click calls `addTask()` / `addNote()` again and creates
 * a duplicate record that survives in localStorage.
 *
 * On success the guard intentionally stays CLOSED until `reset()` is called
 * (when the dialog reopens or the route remounts): the dialog's leave
 * transition keeps the button in the DOM for ~220 ms, so resetting on success
 * would reopen the race. On any failure `end()` restores the form immediately.
 */
export function useSubmitGuard() {
  const submitting = ref(false)

  function begin(): boolean {
    if (submitting.value) return false
    submitting.value = true
    return true
  }

  function end() {
    submitting.value = false
  }

  return { submitting, begin, end, reset: end }
}
