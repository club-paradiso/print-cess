import { DROP_CODE_PATTERN } from "@print-cess/protocol";

export function isPhoneAgent(agent: string) {
  return /iPhone|iPod|Android.*Mobile|Windows Phone|IEMobile|Opera Mini|Mobile.*Firefox/i.test(
    agent,
  );
}

export function readInvite(hash: string) {
  const code = hash.slice(3);
  return hash.startsWith("#i=") && DROP_CODE_PATTERN.test(code) ? code : null;
}
