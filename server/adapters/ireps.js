// Indian Railways E-Procurement System — https://www.ireps.gov.in
// IREPS tender search sits behind a captcha/OTP for anonymous users, so there is
// no public listing we can read without breaking their access controls.
// This adapter reports itself as "link-only" so the UI shows a deep link.
module.exports = (cfg) => ({
  id: cfg.id,
  linkOnly: true,
  async fetch() {
    const err = new Error('IREPS requires captcha/login for tender search — open the portal to browse');
    err.linkOnly = true;
    throw err;
  },
});
