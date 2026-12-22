# Prove It

**App:** https://spendrax.github.io/Prove-It/

Monthly challenges with friends: someone creates an event, everyone trains and shares clips,
then proves it on the day and lands on the leaderboard.

Free stack: **GitHub Pages** (the app) + **Supabase** free plan (accounts, database, private videos).

| Folder | What's in it |
| --- | --- |
| `src/components/` | Screens: `Home`, `EventForm`, `EventPage`, and its parts `Leaderboard`, `ResultForm`, `TrainingFeed` |
| `src/hooks/` | Sign-in, events, one event's data, the camera recorder |
| `src/lib/` | Scoring and ranking (with tests), video upload/download, invite links, dates |
| `src/config.ts` | Supabase project URL + publishable key (public, safe to commit) |
| `supabase/schema.sql` | Tables, who can see or do what, and the video storage rules |
| `supabase/fun.sql` | Added after: reactions, trash talk, training log, picks, hidden results, ideas and the wheel. Run it after `schema.sql` |

```bash
npm install
npm run dev
npm test
```

## Limits

- Free Supabase storage is 1 GB in total, 50 MB per video. Clips filmed in the app are about 10 MB for 30 seconds.
- Training clips are deleted when a member opens the event a week or more after it ends.
- Scores refresh when you reopen the app or the event, not live.
