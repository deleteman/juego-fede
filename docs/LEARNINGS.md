# Aprendizajes

Archivo histórico. El resumen vivo que Claude Code carga siempre está en `.claude/rules/learned.md` (máximo 40 líneas); aquí va el contexto largo y lo que ya se absorbió en un hook, un test o una regla de lint. Se escribe con `/retro`.

Formato de entrada:

```
## AAAA-MM-DD — <título corto>
Contexto: qué se estaba haciendo.
Qué falló: el hecho, sin adjetivos.
Regla resultante: la línea que fue a learned.md o a un rule file.
Mecanismo: hook / lint / test / invariante que lo hace imposible, o "ninguno aún".
```

## 2026-11-14 — Arranque del proyecto
Contexto: diseño cerrado en el GDD; stack decidido en TypeScript, Phaser y Capacitor con la sim en un worker.
Qué falló: nada aún.
Regla resultante: cada corrección de Fernando se convierte en una regla de una línea en el mismo día.
Mecanismo: skill `/retro` y la sección "Aprendizaje recurrente" de CLAUDE.md.
