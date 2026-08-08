# Sueca Divertida

App de cartas (Expo/React Native + TypeScript) para a variante "Sueca Divertida": trunfo secreto,
modo Normal/Invertida e 5 poderes especiais. Single-player contra bots (3 dificuldades) e
multijogador online (até 4 jogadores humanos, lugares vazios podem ser preenchidos com bots).

## Estrutura

- `src/engine` — motor de jogo puro (sem dependências de UI), a única fonte de verdade das regras.
- `src/ai` — bots.
- `src/i18n` — traduções (pt-PT, en, es).
- `src/screens`, `src/components` — interface (Expo/React Native, corre em iOS/Android/Web).
- `src/state` — `GameController` (jogo local) e `OnlineGameController` (jogo online via WebSocket).
- `server/` — servidor Node/WebSocket autoritativo para o modo online (usa o mesmo `src/engine`).

## Correr localmente

```bash
npm install
npm run web        # versão web em http://localhost:8081
npm run android     # precisa de um emulador/dispositivo Android ligado
npm test            # testes automáticos do motor de jogo e da IA
```

Para testar o multijogador localmente, corre o servidor numa janela separada:

```bash
npm run server       # WebSocket em ws://localhost:8787
```

Depois abre a app, "Jogar Online", cria uma sala e partilha o código.

## Publicar o servidor multijogador (para jogar pela internet)

O servidor (`server/`) está pronto para publicar no [Render.com](https://render.com) (tem um
plano gratuito com suporte nativo a WebSockets, sem precisar de cartão de crédito):

1. Cria uma conta gratuita em render.com (isto tenho de ser feito por ti — não posso criar
   contas em teu nome).
2. Publica este projeto num repositório GitHub (se ainda não estiver).
3. No Render, "New +" → "Blueprint", liga o repositório. O ficheiro `render.yaml` na raiz já
   configura tudo automaticamente (usa `server/Dockerfile`).
4. Quando terminar o deploy, o Render dá-te um URL tipo `https://sueca-divertida-server.onrender.com`.
5. Atualiza `DEFAULT_SERVER_URL` em `App.tsx` para `wss://sueca-divertida-server.onrender.com`
   (nota: `wss://`, não `https://`).

O plano gratuito do Render "adormece" o servidor após ~15 min sem uso — a primeira ligação depois
disso demora uns segundos extra a acordar, o que é normal.

## Compilar para Android

```bash
npx expo prebuild -p android   # gera a pasta android/ (só precisa de correr uma vez, ou depois de mudar app.json)
cd android
./gradlew assembleRelease      # produz o .apk em android/app/build/outputs/apk/release/
```

Precisa de Java JDK 17 e do Android SDK instalados (ver variáveis de ambiente `JAVA_HOME` e
`ANDROID_HOME`/`ANDROID_SDK_ROOT`).

Para iOS é preciso um Mac com Xcode, ou o serviço de build na nuvem da Expo (EAS Build).
