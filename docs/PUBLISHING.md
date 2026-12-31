# Publish and update SlideQuest

The ready-to-run public app is [index.html](../index.html). The repository also contains the source, tests, model references and notices. It needs no backend, account or API key. The AI tutor is off by default. Each student decides whether to download its files.

## Before sharing

- Extract the public ZIP into its own folder. Keep the private HTML, lecture originals, personal notes and backups outside it. Never push the parent folder that holds your private edition.
- Check the prepared teaching content and artwork before releasing them. The ZIP excludes the original lectures. Only publish material you have permission to share.
- Decide whether to grant reuse rights to your own work. No open-source license has been selected for SlideQuest. Public GitHub repositories are visible and can be forked. See [GitHub’s licensing guide](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository) and [how to add a license](https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/adding-a-license-to-a-repository). Keep the bundled [third-party notices](../THIRD_PARTY_NOTICES.txt) and [licenses](../licenses/) with the project.
- Use Git or GitHub Desktop for the upload. The HTML exceeds GitHub’s [25 MiB browser upload limit](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github). Do not upload the ZIP as the website.

## First publication with Git

1. Sign in to GitHub and create an empty repository named `slidequest`. For the public GitHub Pages option, choose **Public**. Leave the README, ignore file and license options unselected so the new repository starts empty.
2. From the extracted folder containing `index.html` and `package.json`, run the following in a terminal.

```sh
git init -b main
git add -- .
git status --short
```

3. Review the list. Stop if you see private material, passwords, model downloads or `node_modules`. Replace `YOUR-USERNAME` below with your GitHub username. Use the sign-in prompt from Git or GitHub. Never paste credentials into source files, a remote URL or a chat.

```sh
git commit -m "Publish SlideQuest 2.1"
git remote add origin https://github.com/YOUR-USERNAME/slidequest.git
git push -u origin main
```

4. In the repository, open **Settings → Pages**. Under **Build and deployment**, select **Deploy from a branch**, choose **main** and **/ (root)**, then **Save**. See [GitHub’s Pages instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
5. When the deployment finishes, open the URL shown under **Pages**. It will usually be `https://YOUR-USERNAME.github.io/slidequest/`. Try a quest in a fresh browser profile. Check that AI Tutor shows **Off** and that normal study works without downloading the model.

The repository includes a `.nojekyll` file so Pages can serve the prepared static site directly. No build service or workflow file is required.

## Future releases

Keep the same repository, branch and Pages address. For a fresh source checkout, use the [build and test steps](../README.md#build-and-test). After source changes, run `npm run build` and commit the updated public HTML with the source. Review all staged changes before pushing.

```sh
git status --short
git add -- .
git diff --cached --stat
git commit -m "Update SlideQuest"
git push
```

Pages publishes changes pushed to its selected branch. Students can refresh the same link. Those who use a saved offline copy need the new HTML file. Keep the original filename, location and browser profile when replacing a local copy. A hosted site and a downloaded file have different browser storage, so progress and uploaded decks do not transfer automatically.

## Optional project metrics

The [OpenSSF Criticality Score](https://github.com/ossf/criticality_score) estimates an open-source project's influence using signals such as project age, contributions and releases. It is independent of the license. This package makes no score or certification claim.
