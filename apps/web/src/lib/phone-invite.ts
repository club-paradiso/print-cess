import {
  deriveBulkKeys,
  generateDropCode,
  generateToken,
  hashToken,
  openBulkSignal,
  sealBulkSignal,
  type BulkKeys,
} from "@print-cess/crypto";
import { DROP_CODE_PATTERN } from "@print-cess/protocol";
import { z } from "zod";

import { ApiClientError } from "./api-client";
import {
  createBulkRoom,
  deleteBulkRoom,
  pollBulkAnswer,
  postBulkAnswer,
  postBulkOffer,
  readBulkRoom,
} from "./bulk/signal-client";
import { sleep } from "./bulk/webrtc";

// Reuse the one-answer mailbox, never the print queue. The display owns the
// mailbox. The QR carries an invitation, never the key to the uploaded files.
const invite = z.object({ kind: z.literal("invite"), until: z.number() });
const scan = z.object({ kind: z.literal("scan"), nonce: z.string().length(43) });
const accepted = z.object({
  kind: z.literal("accepted"),
  nonceHash: z.string().length(43),
  until: z.number(),
});
const delivery = z.object({
  kind: z.literal("drop"),
  nonce: z.string().length(43),
  code: z.string().regex(DROP_CODE_PATTERN),
});
export const INVITE_SECONDS = 300;
export const PICK_SECONDS = 600;

export type PhoneLink = { keys: BulkKeys; nonce: string; until: number };

export async function hostPhoneInvite(
  signal: AbortSignal,
  show: (url: string, until: number) => Promise<void>,
  connected: (until: number) => void,
): Promise<string | null> {
  const code = generateDropCode();
  const keys = await deriveBulkKeys(code);
  const owner = generateToken(32);
  const ownerTokenHash = await hashToken(owner, "bulk");
  const until = Date.now() + INVITE_SECONDS * 1000;
  const offer = await sealBulkSignal(keys, "sender", 1, { kind: "invite", until });
  signal.throwIfAborted();
  await createBulkRoom({ roomId: keys.roomId, ownerTokenHash, offer }, signal);
  try {
    signal.throwIfAborted();
    await show(window.location.origin + "/send/to#i=" + code, until);
    const first = await waitForAnswer(keys, owner, 1, until, signal);
    if (!first) return null;
    const { nonce } = scan.parse(first);
    const deadline = Date.now() + PICK_SECONDS * 1000;
    const ack = await sealBulkSignal(keys, "sender", 2, {
      kind: "accepted",
      nonceHash: await hashToken(nonce, "pairing"),
      until: deadline,
    });
    await postBulkOffer(keys.roomId, owner, 2, ack, signal);
    signal.throwIfAborted();
    connected(deadline);
    const second = await waitForAnswer(keys, owner, 2, deadline, signal);
    if (!second) return null;
    const message = delivery.parse(second);
    if (message.nonce !== nonce) throw new Error("Wrong sender");
    return message.code;
  } finally {
    void deleteBulkRoom(keys.roomId, owner);
  }
}

async function waitForAnswer(
  keys: BulkKeys,
  owner: string,
  generation: number,
  until: number,
  signal: AbortSignal,
) {
  let failures = 0;
  while (Date.now() < until) {
    await sleep(1600, signal);
    if (Date.now() >= until) return null;
    if (document.hidden && generation === 1) continue;
    try {
      const state = await pollBulkAnswer(keys.roomId, owner, signal);

      if (state.generation !== generation) throw new Error("Unexpected generation");
      if (state.answer) return await openBulkSignal(keys, "receiver", generation, state.answer);
      failures = 0;
    } catch (error) {
      signal.throwIfAborted();
      if (error instanceof ApiClientError && error.status === 404) return null;
      if (
        ++failures >= 3 ||
        !(
          error instanceof ApiClientError ||
          error instanceof TypeError ||
          error instanceof DOMException
        )
      )
        throw error;
    }
  }
  return null;
}

export async function joinPhoneInvite(code: string, signal: AbortSignal): Promise<PhoneLink> {
  const keys = await deriveBulkKeys(code);
  const room = await readBulkRoom(keys.roomId, signal);
  if (!room || room.generation !== 1 || room.answered) throw new Error("Unavailable");
  const invitation = invite.parse(await openBulkSignal(keys, "sender", 1, room.offer));
  if (invitation.until <= Date.now()) throw new Error("Expired");
  const nonce = generateToken(32);
  await postBulkAnswer(
    keys.roomId,
    1,
    await sealBulkSignal(keys, "receiver", 1, { kind: "scan", nonce }),
    signal,
  );
  // Only the first scanner receives an acknowledgement for its nonce.
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    await sleep(900, signal);
    const state = await readBulkRoom(keys.roomId, signal);
    if (!state) break;
    if (state.generation === 1) continue;
    const ack = accepted.parse(await openBulkSignal(keys, "sender", 2, state.offer));
    if (
      ack.nonceHash !== (await hashToken(nonce, "pairing")) ||
      state.answered ||
      ack.until <= Date.now()
    )
      break;
    return { keys, nonce, until: ack.until };
  }
  throw new Error("No acknowledgement");
}

export async function handOffDrop(link: PhoneLink, code: string, signal: AbortSignal) {
  const { keys, nonce, until } = link;
  if (Date.now() >= until) throw new Error("Expired");
  const answer = await sealBulkSignal(keys, "receiver", 2, { kind: "drop", nonce, code });
  await postBulkAnswer(keys.roomId, 2, answer, signal);
}
