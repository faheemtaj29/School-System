# School server: use it in school and from outside

**The idea:** one always-on computer at school runs the app and the database. A free *Cloudflare Tunnel* gives it your domain
(school.example.com) without opening router ports or buying a fixed IP. In school the same app also works on
`http://<that-computer-IP>:3002` even if the internet is down.

## One-time setup (about 1 hour, with a technician)
1. **Computer:** any always-on PC (8 GB RAM, SSD). Install Node.js LTS, MongoDB Community, Git, Google Chrome (Chrome is used to make PDFs).
2. **Code:** `git clone <your repository>` into e.g. `C:\school`. Copy `.env.local.example` to `.env.local` and fill it in:
   `MONGODB_URI`, a long random `JWT_SECRET`, `PUBLIC_BASE_URL=https://school.example.com`, and the `SMTP_*` lines for email.
3. **Start:** double-click `deploy\start.bat`. It builds the production app, starts it in the background and sets it to start again after a restart. It listens on port `3002` for trusted computers on the same school LAN.
4. **Domain:** buy the domain (any registrar), add it to a free Cloudflare account, then in Cloudflare *Zero Trust > Networks > Tunnels*
   create a tunnel, install `cloudflared` on the school computer as a service and point `school.example.com` to `http://localhost:3002`.
   You get HTTPS automatically.
5. **Backups:** schedule `npm run db:backup` daily in Windows Task Scheduler and copy the `backups` folder to Google Drive/USB weekly.

## Connect another school computer
1. On the server PC, run `ipconfig` and note its IPv4 address, for example `192.168.1.50`.
2. Allow inbound TCP port `3002` in Windows Defender Firewall **only for the Private network**.
3. On another computer connected to the same LAN, open `http://192.168.1.50:3002`.
4. Do not expose port 3002 directly to the internet. Use Cloudflare Tunnel for external access.

## Every time there is a new feature or fix
The developer (or Codex/Claude) changes the code and **pushes it to the repository**. At school, double-click **`deploy\update.bat`**.
It backs up the data, downloads the new version, updates the database structure, rebuilds and restarts. Nothing else to do.

## If you prefer no school computer
Rent a small cloud server (about USD 6/month), run the same steps there. Then it works anywhere, but not inside school when the internet is down.

## Do not skip
- Never share `.env.local`. Keep two backup copies of the database in different places.
- Test every update on a copy first when the school is in exams or fee-collection days.
