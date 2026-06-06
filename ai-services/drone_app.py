data = simulateur.generer_trame()

socketio.emit(
    "trame_drone",
    data
)