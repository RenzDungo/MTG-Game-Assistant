import React, { createContext, useContext, useState, useEffect} from "react"
import {socket} from "./socket"

//Typings
interface Player {
    id: number;
    name: string;
    initial_life: number;
    seat?: number | null;
    lobby_id: string;
}

interface LobbyContextType {
    lobbyId: string | null;
    setLobbyId: (id: string | null) => void;
    lobbyCode: string | null;
    setLobbyCode: (code: string | null) => void;
    player: Player | null;
    setPlayer: React.Dispatch<React.SetStateAction<Player | null>>;
    players: Player[];
    setPlayers: React.Dispatch<React.SetStateAction<Player[]>>; // Setter Function for Players
}

const LobbyContext = createContext<LobbyContextType>({
    lobbyId: null,
    setLobbyId: () => {},
    lobbyCode: null,
    setLobbyCode: () => {},
    player: null,
    setPlayer: () => {},
    players: [],
    setPlayers: ()=>{}
})

export const LobbyProvider: React.FC<{children:React.ReactNode}> = ({children}) => {
    //State Setup
    const [lobbyId, setLobbyId] = useState<string | null>(null);
    const [lobbyCode, setLobbyCode] = useState<string | null>(null);
    const [player,setPlayer] =useState<Player|null>(null);
    const [players, setPlayers] = useState<Player[]>([]);
    
    //Websocket Joining change when lobbyId changes
    useEffect(() => {
        if (!lobbyId) return;
        //console.log("Joising WS lobby:", lobbyId) // Logging for Debugging
        socket.emit("joinLobby",lobbyId);
    }, [lobbyId])

    //Local Storage to keep current lobby

    //Websocket Listeners
    useEffect(()=>{
        socket.on("playerJoined",({player,})=>{
            setPlayers(prev => [...prev, player]);
        })

        socket.on("playerListUpdated", ({players}) => {
            //console.log("WS:Player list Updated:",players);
            setPlayers(players);
        })
        return () => {
            socket.off("playerJoined");
            socket.off("playerListUpdated");
        }
    },[])
    
    //Local Storage Saves
    useEffect(()=> {
        const savedId = localStorage.getItem("lobbyId")
        const savedCode = localStorage.getItem("lobbyCode")
        if (savedId) setLobbyId(savedId);
        if (savedCode) setLobbyCode(savedCode);
    }, [])

      // 💾 Save or remove lobby state in localStorage
    useEffect(() => {
        if (lobbyId) localStorage.setItem("lobbyId", lobbyId);
        else localStorage.removeItem("lobbyId");

        if (lobbyCode) localStorage.setItem("lobbyCode", lobbyCode);
        else localStorage.removeItem("lobbyCode");
    }, [lobbyId, lobbyCode]);
    //For Players
    useEffect(()=>{
        const savedPlayer = localStorage.getItem("player")
        const savedPlayers = localStorage.getItem("players")
        if (savedPlayer){
            try{
                setPlayer(JSON.parse(savedPlayer))
            } catch {}
        }
        if (savedPlayers){
            try{
                setPlayers(JSON.parse(savedPlayers))
            } catch {}
        }
    },[])
    useEffect(()=>{
        if (player) localStorage.setItem("player", JSON.stringify(player));
        else localStorage.removeItem("player")
    },[player])
    useEffect(()=>{
        if (players.length > 0) localStorage.setItem("players", JSON.stringify(players));
        else localStorage.removeItem("players")
    },[players])
    return(
        <LobbyContext.Provider
        value={{
            lobbyId,
            setLobbyId,
            lobbyCode,
            setLobbyCode,

            player,
            setPlayer,
            players,
            setPlayers
        }}
    >
        {children}
    </LobbyContext.Provider>
    )
}

export const useLobby = () => useContext(LobbyContext);