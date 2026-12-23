---
title: Migration and release notes
description: Test the new package scope, switch compiler imports and check an existing application before release.
---

# Migration and release notes

This guide targets the work leading up to 0.8.0. Check the version in your installed package
and the [release notes](https://github.com/vuetrex/vuetrex/releases) before upgrading.
A checkout may contain features that haven't reached npm yet.

## Test a local build

Run these commands in the Vuetrex checkout with Node.js 24 or newer.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm pack
```

In your Vue app, use the **actual tarball path** printed by the last command in place of the
registry name. For example, if the checkout reports version 0.7.0, the command takes this form.

```sh
pnpm add /path/to/vuetrex-vuetrex-0.7.0.tgz 'vue@^3.5.42' 'three@^0.186.0' 'gsap@^3.15.0'
pnpm add -D '@types/three@^0.186.0'
```

This exercises the package's compiled JavaScript, declarations and compiler entry.
Keep local checkout paths out of the application's Vite aliases.

## Change package scope

If you used `@exceeder/vuetrex`, remove it from the app and install the matching
`@vuetrex/vuetrex` build. Update import paths in components, type-only imports, test fixtures
and Vite configuration. Check for old overrides, aliases and lockfile entries too.

| Use | Import |
| --- | --- |
| Vue root, authoring helpers and public types | `@vuetrex/vuetrex` |
| Build-time element predicate or shared tag list | `@vuetrex/vuetrex/compiler` |

Use the [current compiler configuration](/guide/#tell-vue-which-tags-are-scene-elements).
Built-in tags have template declarations. Remove redundant local declarations for those tags,
and keep your own [custom shape registrations](/guide/roof).

## Check an existing scene

1. Run your app's type checker and production build, then open the built page.
2. Change one bound height and verify that the object updates in the existing canvas.
3. Reorder a keyed list while a node is selected. Keep an explicit `id` on the spatial target.
4. Compare the lighting with your previous build. [Studio lighting](/guide/lighting) is opt-in.
5. Leave the route, return, and check for errors or a duplicate canvas.

If a template compiles but nothing draws, see [Troubleshooting](/troubleshooting).
