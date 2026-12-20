// Web Push crypto against the published test vector (RFC 8291, Appendix A), and the cron's time-zone minute.
const { test, expect } = require('@playwright/test');
test('push: RFC 8291 aes128gcm vector and local minutes', async () => {
  const { encryptPush, b64u, unb64u, localMinute } = await import('../worker/push.js');
  const out = await encryptPush(new TextEncoder().encode('When I grow up, I want to be a watermelon'),
    unb64u('BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4'), unb64u('BTBZMqHH6r4Tts7J_aSIgg'),
    { asPrivate: unb64u('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'), asPublic: unb64u('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'), salt: unb64u('DGv6ra1nlYgDCS1FRnbzlw') });
  expect(b64u(out)).toBe('DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
  const t = new Date('2026-12-11T02:00:00Z');
  expect(localMinute('Asia/Kolkata', t)).toBe(7 * 60 + 30);
  expect(localMinute('Europe/London', t)).toBe(2 * 60);
});
