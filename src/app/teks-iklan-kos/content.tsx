import type { Ad } from "@/lib/ad-text";
import { signupOpen } from "@/lib/signup";
import type { T } from "@/lib/i18n-shared";
import { AdMaker } from "./maker";

// Shown on the public page and in the app (/alat).
export function Content({ t, app, start }: { t: T; app?: boolean; start?: Partial<Ad> }) {
  return (
    <>
      <AdMaker join={app ? undefined : signupOpen() ? "/daftar" : "/#kontak"} start={start} />
      <section>
        <h2>{t("Supaya iklannya dibalas", "So people reply")}</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>{t("Tulis harganya. Iklan \"harga tanya saja\" sering dilewati.", "Give the price. People often skip adverts that say \"ask for the price\".")}</li>
          <li>{t("Sebut satu tempat yang dikenal di dekat kos: stasiun, kampus, atau kantor.", "Name one well-known place nearby: a station, campus or office.")}</li>
          <li>{t("Pasang foto kamar, kamar mandi, dan tampak depan, di siang hari.", "Add photos of the room, the bathroom and the front, taken by day.")}</li>
          <li>{t("Tulis yang benar. Kalau kamar mandinya di luar, katakan dari awal.", "Be accurate. If the bathroom is outside, say so from the start.")}</li>
          <li>{t("Hapus iklannya begitu kamar terisi.", "Take the advert down once the room is taken.")}</li>
        </ul>
      </section>
    </>
  );
}
