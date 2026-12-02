export function normalisePhone(input: string): string | null {
  const match = input.replace(/[\s-]/g, "").match(/^(?:\+?254|0)([17]\d{8})$/);
  return match ? `254${match[1]}` : null;
}

export function nextContestantCode(codes: readonly (string | null)[]): string {
  const max = codes.reduce((highest, code) => {
    const match = code?.match(/^C(\d+)$/i);
    if (!match) return highest;
    const value = BigInt(match[1]);
    return value > highest ? value : highest;
  }, BigInt(0));

  return `C${(max + BigInt(1)).toString().padStart(3, "0")}`;
}

export function supportedImageExtension(contentType: string): string | null {
  const extensions: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  return extensions[contentType] ?? null;
}

export function matchesImageSignature(contentType: string, bytes: Uint8Array): boolean {
  if (contentType === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (contentType === "image/png") {
    const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    return signature.every((byte, index) => bytes[index] === byte);
  }
  if (contentType === "image/webp") {
    return (
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
    );
  }
  return false;
}
