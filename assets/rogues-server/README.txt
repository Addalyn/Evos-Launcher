Place AtlasRoguesServer.exe (and any required companion DLLs/files it needs) in this folder:

  assets/rogues-server/AtlasRoguesServer.exe

electron-builder automatically packages everything under assets/ into
resources/assets/rogues-server/ so the launcher can run the Co-op Relay Server
in both development and packaged retail builds.
