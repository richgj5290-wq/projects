function randomId() {
  return (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
}

export function getParticipantId() {
  let id = sessionStorage.getItem("us_participant_id");
  if (!id) {
    id = randomId();
    sessionStorage.setItem("us_participant_id", id);
  }
  return id;
}

// localStorage (not sessionStorage) so the presenter token is reachable from
// a second tab/window opened for the projector (Stage view).
export function savePresenterToken(sessionId, token) {
  localStorage.setItem(`us_presenter_${sessionId}`, token);
}

export function getPresenterToken(sessionId) {
  return localStorage.getItem(`us_presenter_${sessionId}`);
}
