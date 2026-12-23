# Kozin promo video — storyboard (2026-12-23)

30 seconds, 9:16 for Reels/TikTok/WhatsApp Status (a 16:9 cut for the
landing page uses the same shots). Indonesian voice-over, English subtitles.

## Rules
- **Only made-up data on screen.** Screens come from the landing page demo
  (`/landing`, "Lihat isinya"): Rina, Sari & Budi, Ayu, Kos Melati. Never
  the real app at /kamar, /pembayaran etc.: it shows real tenants, KTP
  photos, bank numbers and meter numbers.
- Every claim must be true in the app today. Automatic WhatsApp is NOT
  built: say "sekali ketuk" (one tap), never "otomatis terkirim".
- Move-in day = due day. One idea, one scene, never two features.
- AI video can't draw the real interface correctly. Real screens go in as
  start frames or as screen recordings; the AI only adds motion and the
  people/place shots.

## Shots

| # | Sec | Picture | Voice-over (ID) | Subtitle (EN) |
|---|---|---|---|---|
| 1 | 0–3 | Kos owner at night, notebook full of crossed-out rent notes, WhatsApp pinging | "Masih nyatet sewa kos di buku?" | Still tracking rent in a notebook? |
| 2 | 3–7 | Phone screen: Kozin Dashboard (demo tab "Dashboard"), room map lights up empty / occupied / booked | "Kozin: semua kamar dalam satu layar." | Every room on one screen. |
| 3 | 7–11 | Demo tab "Pembayaran": Rina's row, "Masuk tgl 5 → tagihan tiap tgl 5" | "Masuk tanggal 5? Tagihannya tiap tanggal 5, dibuat sendiri." | Moved in on the 5th? Billed every 5th, made for you. |
| 4 | 11–15 | Tap "Kirim pengingat WA" → WhatsApp bubble with the reminder | "Pengingat WhatsApp, sekali ketuk. Kata-katanya bisa Anda ubah." | One-tap WhatsApp reminder, in your own words. |
| 5 | 15–19 | Bill row: rent + "Air Rp50.000" on one bill; QRIS / e-wallet chips | "Air, parkir, wifi ikut tagihan. Bayar lewat transfer, QRIS, atau e-wallet." | Water, parking, wifi on the same bill. Transfer, QRIS or e-wallet. |
| 6 | 19–23 | Demo tab "Laporan": profit number counts up | "Untung bersih tiap bulan, langsung kelihatan." | Your monthly profit at a glance. |
| 7 | 23–26 | "Lunas" + confetti burst (the app's own celebration) | "Semua lunas. Mantap!" | All paid. |
| 8 | 26–30 | Logo, "kozin.id", "Gabung daftar tunggu" | "Kozin. Kelola kos jadi cozy. Daftar di kozin.id." | Join the waitlist at kozin.id. |

## Higgsfield prompts (paste into the model, 9:16)

- **Shot 1** (text-to-video, Seedance 2.6 / "auto", 4 s): "Night, small
  Indonesian boarding house office, warm lamp, a tired landlord in his 30s
  flips a paper notebook full of crossed-out numbers, phone on the desk
  buzzing with WhatsApp notifications, handheld close-up, realistic, soft
  film grain, no readable text."
- **Shots 2–7** (image-to-video, start_image = screenshot of the demo tab,
  4 s each): "A hand holds a phone showing this exact app screen; subtle
  camera push-in, screen content stays still and sharp, cozy teal and cream
  colours, daylight." Keep `generate_audio` off; voice-over is added after.
- **Shot 8**: no AI. Logo card made in the editor.

Generate drafts at 480p/720p first (cheaper), then the final at 1080p.

## Editing
Join shots, voice-over and subtitles in CapCut, or in Remotion (free for up
to 3 people) where shots 2–7 can be real screen recordings of `/landing`
instead of AI. Music: royalty-free only.
