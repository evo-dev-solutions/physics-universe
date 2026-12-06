# Launch kit (drafts, never auto-posted)

Each block is a draft for a human to review and post by hand.

## One-line description

PhysicsUniverse: a physics lab in your browser. Launch a projectile, swing a pendulum, bounce a spring, collide balls, and compare the measurements with the textbook formulas.

## Short post (English)

I built PhysicsUniverse, an open-source physics lab that runs in the browser. Four experiments with real integration (RK4), live energy and momentum, and measured periods compared with the formulas. Live: https://evo-dev-solutions.netlify.app/physics-universe/ Code: https://github.com/evo-dev-solutions/physics-universe

## Short post (French)

J'ai publié PhysicsUniverse, un labo de physique open source dans le navigateur : projectile, pendule, ressort et collisions, avec intégration RK4, énergie et quantité de mouvement en direct, et des périodes mesurées comparées aux formules. En ligne : https://evo-dev-solutions.netlify.app/physics-universe/ Code : https://github.com/evo-dev-solutions/physics-universe

## Talking points

- Zero runtime dependencies; the integrator and models are plain TypeScript with unit tests against known formulas.
- Every number is checked: the projectile range, the pendulum period, the spring period, and conservation laws.
- Honest about the models: point masses in two dimensions.
