# Process: blueprint to impact

Base: 5ad9e50b5e822226f9706fff20af13bea7bdef79. Existing Clarify / Elevate / Create / Rise & Optimize copy, translations, hash landing, and timeline retained.
The Canvas UI React WebGL renderer is source-vendored from DavidHDev/canvas-ui (same renderer/API as supplied reference), rather than invoking a registry install. The existing project already includes three and @types/three. Upstream blob IDs: bdedc5c4023cffe626ed6f7cad6f19f2b980ff35, 6204d95dc31309d5d7cc262f68e5df12344e59f1, 9d42c1c5f79f447c3205a4e931f4d1eec5d0c9db, cebaa297932d7b31f36e7d1a4552bc47ed16a948, b139dc58a9749d387da4e0cf6f638bb0b246b9a9. See canvasui/LICENSE.md. 
The monogram geometry is derived from public/images/lionovart-icon.svg, excluding its background square. Other visuals use existing service-gallery assets as illustrative compositions, not customer work or measured performance. The line chart is symbolic, without quantitative claims.
Only the active first stage mounts the GPU component. Static SVG fallback persists until the renderer loads, with no pointer interception. Reduced motion and save-data use static visuals. Scroll resumes control after step selection.
