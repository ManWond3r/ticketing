const tokenAlphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export function createRecoveryToken(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(32));
  let output = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index];
    const hasSecond = index + 1 < bytes.length;
    const hasThird = index + 2 < bytes.length;
    const second = hasSecond ? bytes[index + 1] : 0;
    const third = hasThird ? bytes[index + 2] : 0;
    output += tokenAlphabet[first >> 2];
    output += tokenAlphabet[((first & 3) << 4) | (second >> 4)];
    if (hasSecond) output += tokenAlphabet[((second & 15) << 2) | (third >> 6)];
    if (hasThird) output += tokenAlphabet[third & 63];
  }
  return output;
}
