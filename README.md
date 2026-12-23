# LoadShedding (MVP)
Needs Node 18+.

    npm install
    npm run dev                      # open http://localhost:5173 in two different browsers
    npm run build && npm start       # production, port 3001

Controls: WASD move, Shift run, Space jump, E sit, drag to look, Esc close chat.
Chat: stand close, press Chat, the other player accepts.

Before a public launch: serve over HTTPS; replace data.json with a real database; have people
review reports (three reports currently auto-suspend, which can be abused); greatly expand the
Bangla/Banglish filter (word filters can be evaded); replace the 18+ checkbox with real age safeguards.
