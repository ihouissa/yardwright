# Security

## Report a problem

Please report it in private: on the page of this repository on GitHub, open **Security**, then **Report a vulnerability**. Do not open a public issue for it. Tell what you did, what happened, and what you expected.

This is a small project, so there is no promised time for an answer.

## What is not protected yet

- There is no sign-in. Anybody who can open the page can use everything in it.
- All data is in the storage of the browser, without encryption. Anybody who uses the same browser can read it.
- The "customer", "crew" and "owner" pages are views in the same demo. They do not keep anything secret from each other.
- `app/serve.py` is a small file server for your own computer. It listens on `127.0.0.1`. Do not put it on the internet.

So: use made-up data only.
