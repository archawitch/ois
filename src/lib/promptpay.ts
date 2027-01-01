function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${id}${len}${value}`;
}

export function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function normalizePromptPayTarget(input: string): { digits: string; type: "mobile" | "nid" | "ewallet" | "invalid" } {
  const digits = input.replace(/[^\d]/g, "");
  if (digits.length === 10 && digits.startsWith("0")) {
    return { digits, type: "mobile" };
  }
  if (digits.length === 13) {
    return { digits, type: "nid" };
  }
  if (digits.length === 15) {
    return { digits, type: "ewallet" };
  }
  return { digits, type: "invalid" };
}

export function generatePromptPayPayload(target: string, amount?: number): string {
  const { digits, type } = normalizePromptPayTarget(target);
  if (type === "invalid") {
    throw new Error("กรุณากรอกเบอร์มือถือ 10 หลัก, เลขบัตรประชาชน 13 หลัก หรือ e-Wallet 15 หลัก");
  }

  let subTag = "";
  let subVal = "";
  if (type === "mobile") {
    subTag = "01";
    subVal = "0066" + digits.slice(1);
  } else if (type === "nid") {
    subTag = "02";
    subVal = digits;
  } else {
    subTag = "03";
    subVal = digits;
  }

  const merchantAccount = tlv("00", "A000000677010111") + tlv(subTag, subVal);
  const hasAmount = typeof amount === "number" && Number.isFinite(amount) && amount > 0;

  let payload = "";
  payload += tlv("00", "01"); // Payload Format Indicator
  payload += tlv("01", hasAmount ? "12" : "11"); // Dynamic (12) if amount, else Static (11)
  payload += tlv("29", merchantAccount); // PromptPay Merchant Account
  payload += tlv("53", "764"); // THB
  if (hasAmount) {
    payload += tlv("54", amount!.toFixed(2));
  }
  payload += tlv("58", "TH"); // Thailand
  payload += "6304"; // CRC tag & length

  return payload + crc16Ccitt(payload);
}
