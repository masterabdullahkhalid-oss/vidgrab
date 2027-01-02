# When something fails

## A new version is broken: back to the last good one
Every live version has a tag (`v54`, `v55` and so on). This makes a new commit with the old files; nothing is erased or forced.
```
git fetch origin --tags
git switch -c back origin/main
git restore --source=v55 --staged --worktree :/
git commit -m "Back to v55"
git push origin back:main
```
Put the last good tag in place of `v55`. Then look at the home page, one language and one save.
Visitors' browsers keep files by their `?v=` number. So the next repaired version needs a higher `V` than the broken one.

## The download service (TikWM) is down
The site says so within 12 seconds, keeps the links, offers TikTok's own player and tests the service every 3 minutes.
Nothing has to be done. To switch a source on or off without a build, change `sources.json` and push it.
A second source needs the owner's yes, written terms that allow a public site with ads, its entry in `sources.js`, and its name on the privacy page.

## GitHub Pages is down or too small (soft limit 100 GB a month)
Ready steps for Cloudflare Pages, free. The owner does these; they need the Cloudflare account.
1. Cloudflare, Workers & Pages, Create, Pages, connect the repository `vidgrab`, branch `main`.
2. Build command: empty. Output folder: `/`. The pages in the repository are already built.
3. Open the `*.pages.dev` address and test one save. Check that no file is above 25 MiB: the largest is the speech program, 21 MiB.
4. Custom domains, add `vidgrabweb.com`. Cloudflare changes the DNS record itself.
5. To go back: remove the custom domain there and put back the old DNS record. Write that record down before step 4.
