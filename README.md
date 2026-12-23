# FRONTEND-XCCM1-2028
Amelioration des interfaces de la plateforme. 

## Vérifications

```bash
npm ci
npm run lint     # affiché, ne bloque pas encore : il reste des erreurs anciennes à corriger
npm run build    # construction, avec la vérification des types TypeScript
```

Sur GitHub, `.github/workflows/tests.yml` lance le lint et la construction à chaque push, sur toutes les branches.
Seule la construction bloque. Aucun déploiement, aucun secret.
