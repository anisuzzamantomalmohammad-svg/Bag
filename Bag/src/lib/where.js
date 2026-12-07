// Where you are, only when you allow it (2.6, for "near you" places).
// Never asks by itself: ask=true only when you tap "Near you".
let Location = null;
try { Location = require('expo-location'); } catch (e) { Location = null; }

export async function hereNow({ ask = false } = {}) {
  if (!Location) return null;
  try {
    let perm = await Location.getForegroundPermissionsAsync();
    if (!perm.granted && ask && perm.canAskAgain !== false) perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return null;
    const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 });
    const pos = last || await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return pos && pos.coords ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : null;
  } catch (e) {
    return null;
  }
}
