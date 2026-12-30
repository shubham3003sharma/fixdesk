# FixDesk design

**Why:** a small, public MERN demo that shows prospective clients a complete business workflow. It is a personal demo project, not client work.

**What:** a job tracker for a phone and laptop repair shop.

- Customers submit a repair request and get a tracking code. The code shows status only, never contact details, notes or price.
- Staff see a dashboard, a searchable job list and a job page with notes, price and status history.
- Jobs move New -> In progress -> Ready -> Collected, one step at a time (one step back is allowed to correct mistakes).
- Two roles: the owner sees revenue and can set prices; the technician cannot see revenue.
- "Try the demo" signs a visitor in as either role without an account.
- All data is made up and resets regularly.

**Not included:** payments, email or SMS, multiple shops.

**Approaches considered:** job tracker (chosen: easy to understand, shows a full workflow), invoice portal (payments add scope), stock dashboard (very common, close to past employer work).

**How:** React and TypeScript, Express, MongoDB through Mongoose. In production Express serves the built React app, so there is one thing to deploy. Local development and tests use an in-memory MongoDB, so nothing needs installing.
