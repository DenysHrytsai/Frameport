# Privacy policy

Last updated: 26 December 2026.

Frameport is a Figma plugin and this website, made as an engineering thesis project at
Politechnika Opolska. This page says what data they handle and why.

## The plugin

The plugin reads the open Figma file on your computer and builds the project there. To use it,
you sign in to this website once; the plugin then keeps a token on your computer that says
which account it belongs to, with your name, email address and picture to show it. **Your design is not sent anywhere** unless you turn on **Save to
My projects** when exporting: only then is that export uploaded to your account.

Settings such as *Your components* are saved in the Figma file itself.

## The website

**Signing in.** You sign in with Figma, GitHub or Google. From the account you choose, we get
its id, your name, email address and profile picture, and nothing else: no access to your
files, repositories or contacts. They are stored with your account, and kept in a session
cookie, sealed so that only the site can read it, while you stay signed in. For the plugin we
keep only a fingerprint (hash) of its token and when it last saved an export; signing out in the
plugin, or Disconnect on your Account page, deletes them.

**More than one way in.** On your Account page you can connect a second Figma, GitHub or Google
account. We keep its id and email address (or name) until you disconnect it. If that account
already had projects here, they move into the one you connect it to.

**My projects.** Projects you save from the plugin are stored with your account: the exported
files, the page list and the warnings. No other user can see them.
The site and its database run on a Microsoft Azure server in Belgium.

**Cookies.** One cookie for the session, and a short-lived one during sign-in that guards
against forged requests. No analytics, no advertising, no tracking across sites.

## Your rights

You can delete your account with everything in it on the Account page. It leaves the site at once,
and the nightly database backups within two days.
You can also ask what we keep about you, or have it corrected. Signing out removes the session from your browser. Under the GDPR you can also
complain to your data protection authority (in Poland, the UODO).

## Contact

Open an issue on [GitHub](https://github.com/DenysHrytsai/Frameport/issues), or write to the
author through the profile there.
