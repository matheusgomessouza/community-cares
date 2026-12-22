/* global module, process */
// The workers inherit this zone. In UTC-3, the zone of the server, a test of
// the Brazil day cannot tell it from the phone day.
module.exports = () => {
  process.env.TZ = "UTC";
};
