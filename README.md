# MUSDAA Bible School (preview)

Data is saved only in each visitor's browser. It is NOT a secure login yet.

## Try the roles
- Learner: sign in with any email
- Teacher: teacher@demo.musdaa
- Admin: admin@demo.musdaa

These demo accounts only change data on your own device. Remove them when Supabase is connected.

## Termux: first upload
    pkg update && pkg install git unzip
    termux-setup-storage
    cd ~ && unzip ~/storage/downloads/musdaa-bible-school.zip
    cd musdaa-bible-school
    git config --global user.name "Your Name"
    git config --global user.email "you@example.com"
    git init
    git add .
    git commit -m "First version"
    git branch -M main
    git remote add origin https://github.com/USERNAME/musdaa-bible-school.git
    git push -u origin main

When asked for a password, paste a GitHub personal access token (not your password).

## Later changes
    git add . && git commit -m "What I changed" && git push

## Render
New > Static Site > choose the repo. Build command: empty. Publish directory: .

## Icons
Replace icons/icon-192.png and icons/icon-512.png with your own (same names and sizes).
