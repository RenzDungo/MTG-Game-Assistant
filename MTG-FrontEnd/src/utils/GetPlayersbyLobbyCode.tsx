const API_URL = import.meta.env.VITE_API_URL;
export default async function getPlayersbyLobbyCode(lobbycode: string) {
    try {
        const res = await fetch(`${API_URL}/api/lobby/${lobbycode}/players`)
        const data = await res.json();
        if (!data.success) {
            console.error("Players not Found")
            return
        }
        return(data.players)
        } catch (error){
            console.error("Error Fetching Players")
        }
}