<p align="center"><img src="docs/brand/yardwright.svg" width="112" height="112" alt="Yardwright icon: a boat in a lift on a blue tile"></p>

<h1 align="center">Yardwright</h1>

<p align="center"><b>One plan for every boat in the yard.</b></p>

<p align="center">A boatyard has many boats, but the same crews, sheds and lifts. Yardwright plans them together, and shows what happens to the others when one boat is late.</p>

<p align="center">
  <img alt="status: demo" src="https://img.shields.io/badge/status-demo-2563eb?style=flat-square">
  <img alt="runs in: your browser" src="https://img.shields.io/badge/runs%20in-your%20browser-2563eb?style=flat-square">
  <img alt="install: nothing" src="https://img.shields.io/badge/install-nothing-2563eb?style=flat-square">
  <img alt="account: not needed" src="https://img.shields.io/badge/account-not%20needed-2563eb?style=flat-square">
  <img alt="licence: MIT" src="https://img.shields.io/badge/licence-MIT-2563eb?style=flat-square">
</p>

<p align="center"><a href="https://github.com/ihouissa/all-hands-build"><img src="docs/brand/allhandsbuild.svg" width="18" height="18" align="center" alt=""></a> Part of <a href="https://github.com/ihouissa/all-hands-build"><b>All Hands Build</b></a>: open-source construction software, built together.</p>

<p align="center"><a href="#a-tour">A tour</a> · <a href="#start-it">Start it</a> · <a href="#build-it-with-us">Build it with us</a> · <a href="#what-it-cannot-do-yet">Limits</a> · <a href="#how-it-works">How it works</a></p>

<p align="center"><img src="docs/pictures/map.webp" alt="A 3D map of a made-up boatyard, with a name on each boat"></p>

<p align="center"><sub><b>Harbour Yard, the made-up yard in the demo.</b> Move the slider to see where each boat stands on any day.</sub></p>

> [!NOTE]
> **Yardwright is for everybody who keeps boats moving.** Yard managers, lift operators, painters, engineers, and owners who only want to know when. You do not need to write code to help. [Come and say hello](https://github.com/ihouissa/yardwright/discussions).

## What it does

- **Yard plan.** All boats, stages, sheds, lifts and crews on one page, with a list of what needs a decision.
- **What if a boat is late?** It shows which other boats move and which dates are missed. Nothing changes until you choose "Use this plan".
- **Jobs.** Stages and tasks, permits, signatures, hours, orders, expected cost and bills for each boat.
- **Store.** A crew asks for paint and materials on the phone, the store prepares them, a runner brings them, and the cost goes on that boat's job. Scan barcodes with a phone or a USB scanner, and print QR labels. Batches with a use-by date: the first date goes out first, and old paint is stopped. Order what runs low, and the crew sees when it comes.
- **Lift bookings.** Owners ask for a date, or book one, by the rules of the yard.
- **Yard rules.** Lift days, lift sizes, crews, prices and what an owner must answer are settings, not code.
- **Phone pages.** A crew reports progress, hours and "I found something". An owner says yes or no to extra work and its price.
- **3D map.** Where each boat stands on any day.

## A tour

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/pictures/plan.webp" alt="The yard plan"><br><b>The yard plan.</b> One row for each boat, and a list of what needs a decision.</td>
    <td width="50%" valign="top"><img src="docs/pictures/what-if.webp" alt="What if a boat is late?"><br><b>What if a boat is late?.</b> See who else moves. Nothing changes until you say so.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="docs/pictures/job.webp" alt="One boat, one job"><br><b>One boat, one job.</b> Stages, extra work, hours, cost and bills.</td>
    <td width="50%" valign="top"><img src="docs/pictures/phone.webp" alt="On the phone"><br><b>On the phone.</b> Pages for the crew, the owner and the customer.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="docs/pictures/store.webp" alt="The store with its requests"><br><b>The store.</b> What the crews ask for, what is ready, what is late and what runs low.</td>
    <td width="50%" valign="top"><img src="docs/pictures/store-phone.webp" alt="Phone pages of the store"><br><b>Ask, bring, deliver.</b> The crew stays at the boat. The runner sees what to bring and where.</td>
  </tr>
</table>

Everything in the pictures is made up: people, companies, sites and prices.

## Status

**In development. This is a demo that you can use, not a finished product.**

- It works in the browser with a made-up yard, 22 made-up boats and made-up prices. "Today" in the demo is always 9 February 2027.
- There is **no server, no sign-in and no user accounts** yet. Everything that you change stays in your own browser. Two people cannot share one yard. The Store has the same limit: the crew, the store and the runner are pages in one browser, so a request does not reach another phone.
- No working yard has used it.

## Start it

You need Python 3 and a browser. There is nothing to install or build.

```bash
python3 app/serve.py
```

Open **http://127.0.0.1:3260/app.html**, then:

1. Click **What if a boat is late?** and look at the blue bars: this work moves.
2. Click **Aurelia** in the plan to open the job, and look at **Costs**.
3. Click **A painter**, then **Ask the store**, and send a request. Open **Store** to prepare it, and **A runner** to deliver it.
4. Click **Map** and move the slider to a later day.

**Start again**, in the menu on a computer, brings the first data back. The 3D viewer and its area editor are at http://127.0.0.1:3260/.

Another port: `PORT=8080 python3 app/serve.py`.

## Build it with us
Yardwright is free and open source, and it is at an early stage. It gets better with help from yard managers, lift operators, boatbuilders and crews. **You do not need to write code.**

- **Tell us how you work.** [Share an idea](https://github.com/ihouissa/yardwright/issues/new/choose), or talk about it in [Discussions](https://github.com/ihouissa/yardwright/discussions).
- **Report what goes wrong.** A short [bug report](https://github.com/ihouissa/yardwright/issues/new/choose) with a picture is a real help.
- **Improve the words.** Clearer guides and translations are as welcome as code.
- **Write code.** [CONTRIBUTING.md](CONTRIBUTING.md) shows how to set up, test and propose a change.

Good places to start:

- Tell us **how your yard plans a week**, and what the plan here gets wrong.
- Add public holidays and work at weekends to the planning rules in `app/plan.js`.
- Help to design the server, so that two people can share one yard.

New here, or not sure? Ask. Simple questions are welcome, and we follow a short [code of conduct](CODE_OF_CONDUCT.md).

## What it cannot do yet

- Save data on a server, sign people in, or decide who may see prices.
- Send an email or a message, or take a payment.
- Know public holidays, tides or work at weekends. It plans from Monday to Friday.
- Make a map for your own yard with a few clicks. See [Your own yard](docs/your-own-yard.md).

**Safety and money.** Yardwright helps to plan. It does not replace a permit system, a lift plan or the lift operator. The size and weight limits in the demo are made up. The costs and bills are simple sums: check them before you use them.

Do not put real customer data on a shared computer: anybody who uses the same browser can read it.

## How it works

Plain web pages without a build step. The rules for planning, money and the store are three files with their own tests. Read [How it works](docs/how-it-works.md).

| Page | About |
|---|---|
| [Plan the yard](docs/plan.md) | The plan, warnings, "what if" |
| [Jobs, costs and bills](docs/jobs.md) | One boat from start to bill |
| [Store](docs/store.md) | Requests, stock, deliveries, returns |
| [Lift bookings](docs/bookings.md) | Requests, free dates, the page for customers |
| [Map](docs/map.md) | The 3D yard and its areas |
| [Settings](docs/settings.md) | Every yard rule |
| [Your own yard](docs/your-own-yard.md) | Other data and another 3D model |

## All Hands Build

[All Hands Build](https://github.com/ihouissa/all-hands-build) is a family of six open-source apps for people who build things. They share one look, and each works alone.

<table>
  <tr>
    <td width="16%" align="center" valign="top"><img src="docs/brand/unclash.svg" width="56" height="56" alt=""><br><a href="https://github.com/ihouissa/unclash"><b>Unclash</b></a><br>Finds where the trades of a building clash, and helps you decide what to do</td>
    <td width="16%" align="center" valign="top"><img src="docs/brand/barrow.svg" width="56" height="56" alt=""><br><a href="https://github.com/ihouissa/barrow"><b>Barrow</b></a><br>Notes, issues, news and chat for a building site</td>
    <td width="16%" align="center" valign="top"><img src="docs/brand/yardwright.svg" width="56" height="56" alt=""><br><b>Yardwright</b><br>Plans the work of a boatyard</td>
    <td width="16%" align="center" valign="top"><img src="docs/brand/vouch.svg" width="56" height="56" alt=""><br><a href="https://github.com/ihouissa/vouch"><b>Vouch</b></a><br>Shows what a building change does to drawings, quantities, cost and dates</td>
    <td width="16%" align="center" valign="top"><img src="docs/brand/sitehand.svg" width="56" height="56" alt=""><br><a href="https://github.com/ihouissa/sitehand"><b>Sitehand</b></a><br>From the first visit to the last payment, for small trade businesses</td>
    <td width="16%" align="center" valign="top"><img src="docs/brand/goodrepair.svg" width="56" height="56" alt=""><br><a href="https://github.com/ihouissa/goodrepair"><b>Goodrepair</b></a><br>Every room, its condition and its history, in one place</td>
  </tr>
</table>

## Contributing, licence, credits

[How to contribute](CONTRIBUTING.md). [How to report a security problem](SECURITY.md).

Yardwright has the [MIT licence](LICENSE). Fonts, icons and the 3D library have their own free licences: see [NOTICE](NOTICE.md). All boats, people, companies and prices, and the yard itself, are made up.

Started by [Ibrahim Houissa](https://github.com/ihouissa). Everybody who helps is welcome.
