import { InviteSender } from "@/components/drop/invite-sender";
import { requestLocale } from "@/lib/request-locale";

export { metadata } from "../page";

export default async function SendToPhonePage() {
  return <InviteSender initialLocale={await requestLocale()} />;
}
