<a href="https://layerwise.app"><img src="https://layerwise.app/powered-by.png" alt="Powered by Layerwise" width="174" height="28"></a>

# Callback

A hiring app for small teams: a careers page people enjoy reading, 1 board for
every candidate, and interview scorecards nobody can copy from each other.

- **Sealed scorecards.** You see who finished, not what they wrote, until your
  own card is sent. Then all of them open side by side, and the lines where
  people disagree move to the top.
- **Waiting time you can see.** A strip slides out of its column day by day.
  After the number of days in the settings it hangs half off the board, and
  1 click opens the next step.
- **Nobody forgotten.** A job closes only when every candidate has an answer
  that a person read and sent.
- **1 private page for each candidate**, where they choose an interview time and
  see what comes next. No account.

`/` explains the app, `/careers/osgood-and-pine` is a sample careers page, and
`/demo` is the whole team side with a sample company. The demo runs in the
visitor's browser and writes nothing to the server.

## Make it yours

Everything people change first is in [`src/config.ts`](src/config.ts): the name,
colors, fonts, limits, and which parts are switched on. Colors and fonts reach
every page and every email from there. If you pick another font, also import its
files in `src/styles/design-system.css`. The logo files are in `public/`.

| Part in `config.parts` | What it does                                              |
| ---------------------- | --------------------------------------------------------- |
| `demo`                 | `/demo` and the links to it                               |
| `numbers`              | The Numbers page                                          |
| `firstLook`            | Hiding names, schools, and addresses on the first look    |
| `csvExport`            | Export as CSV                                             |
| `layerwiseBadge`       | The badge at the bottom of public pages                   |
| `sampleInSearch`       | Whether search engines may list the made-up sample company |

When you connect your own domain, set `url` in `src/lib/site.ts` to it.

## Change the sample company

The sample is plain files in `src/sample`. `types.ts` explains every field.

| File                | What's in it                                              |
| ------------------- | --------------------------------------------------------- |
| `company.ts`        | The company, its careers page text, and the 6 team members |
| `jobs/*.ts`         | 1 file for each job: text, pay, steps, things to judge    |
| `candidates/*.ts`   | The people for each job, with notes, cards, and resumes   |

Dates are counted in days from today, so the sample never gets old.

### Replace 1 job

1. Edit the job's file in `src/sample/jobs`, for example `bookkeeper.ts`.
   Change the `title`, the texts, the pay, and the `slug`, which is its address.
   Keep the `key`: the candidates point at it.
2. If you rename a step or change its `judge` list, open the file with the same
   name in `src/sample/candidates` and use the new step names there. Each card
   needs 1 mark for each thing to judge, in the same order. If you change the
   questions, change each person's `answers`.
3. If you changed a candidate, run `pnpm resumes` to make the PDFs again.
4. Run `pnpm test`. It names the job, step, or person that doesn't fit.

The careers page, the job page, its share picture, and the form change at once.
The demo notices that the files changed and starts over with the new sample.

To add a job, create a file in both folders and list them in both `index.ts`
files. The order in `jobs/index.ts` is the order on the careers page.

## Who can see what

| Who            | Sees                                                                   |
| -------------- | ---------------------------------------------------------------------- |
| Everyone       | Careers and job pages                                                  |
| Candidate      | Their own page, through a link with a random 128-bit token             |
| Interviewer    | Only the people they interview, without pay or email address           |
| Hiring manager | Everything about the jobs they run                                     |
| Owner          | Everything in their company, except sealed cards, like everybody else  |

Roles are checked on the server in every action, in `src/core`. The seal is
`loadRounds` in `src/core/rounds.ts`, the only place that reads other people's
cards. Notes from others also wait until your card is sent.

Resumes are private files. They leave only through `/dashboard/files/<id>`,
which checks the role and always sends a download. The app draws the pages as
pictures, so nothing inside a PDF runs.

## How it's built

TanStack Start, React, Tailwind CSS, Drizzle on Cloudflare D1, Better Auth, and
Layerwise Storage and Email.

| Folder            | What's in it                                                    |
| ----------------- | --------------------------------------------------------------- |
| `src/core`        | Every rule and every action, without a framework                |
| `src/core/team`   | The actions of the team side, each with the role it needs       |
| `src/server`      | Connects `src/core` to the database, files, email, and sessions |
| `src/demo`        | Runs the same actions on SQLite in the browser                  |
| `src/team`        | The team side's pages, for `/dashboard` and `/demo`             |
| `src/public-site` | Home, careers, job, form, and the candidate's page              |
| `tests`           | The rules, run against a real SQLite database                   |

The rules run in 3 places from the same code: on the server, in the demo, and
in the tests. A visible board asks for changes every 10 seconds. A hidden tab
never does.

```bash
pnpm test           # the rules
pnpm lint
pnpm check-types
pnpm build
pnpm resumes        # makes the sample resumes again
pnpm letters        # makes the letters for share pictures again
pnpm db:generate --name <what_changed>   # after a change in src/db/schema.ts
pnpm db:migrate     # applies it to the local database
```

## Email

At most 100 emails a day go out, sign-in codes included, counted in the
database. Every action is saved first: if its email fails, the page says so, and
candidates still find the message on their private page. Your Layerwise plan may
have a lower daily limit. In the local preview nothing is really sent. Messages
are under Email → Local.

There are no scheduled tasks. Settings lists people whose data is older than the
time you chose, and an owner deletes them.

## Credits

### Photos

All photos are free under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
They were cropped and graded to look like 1 series.

| File in `public/photos`                 | Title and source                                                                                                     | Author            |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ----------------- |
| `canoe-in-mist`, `canoe-in-mist-tall`   | [Morning Ride](https://commons.wikimedia.org/wiki/File:Morning_Ride_(Unsplash).jpg)                                  | Teddy Kelley      |
| `bow-over-dark-water`                   | [Geometric Boat](https://commons.wikimedia.org/wiki/File:Geometric_Boat_(Unsplash).jpg)                              | Richard Sangi     |
| `block-plane`                           | [Shaving wood](https://commons.wikimedia.org/wiki/File:Shaving_wood_(Unsplash).jpg)                                  | fireskystudios.com |
| `sanding-a-plank`                       | [Woodworker in a workshop](https://commons.wikimedia.org/wiki/File:Woodworker_in_a_workshop_(Unsplash).jpg)          | Ian Schneider     |
| `boats-at-rest`                         | [Placid lake boats](https://commons.wikimedia.org/wiki/File:Placid_lake_boats_(Unsplash).jpg)                        | Mario Ho          |
| `shavings-in-window-light`              | [Carpenter at work](https://www.shopify.com/stock-photos/photos/carpenter-at-work)                                   | Matthew Henry     |
| `hands-on-plane`                        | [Man crafting wood](https://www.shopify.com/stock-photos/photos/man-crafting-wood)                                   | Matthew Henry     |

### Fonts

Both are self-hosted under the [SIL Open Font License 1.1](https://openfontlicense.org).

- [League Gothic](https://github.com/theleagueof/league-gothic), The League of Moveable Type
- [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next), Braille Institute of America

Osgood & Pine and everyone in the sample are made up.
