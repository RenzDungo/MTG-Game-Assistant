import { useEffect, useState } from "react";
import { Button, Card, Col, Container, Row } from "react-bootstrap";
import { useLobby } from "../LobbyContext";
import getPlayersbyLobbyCode from "../utils/GetPlayersbyLobbyCode";

const API_URL = import.meta.env.VITE_API_URL;
interface HomePageProps{
    setPage: (page:string) => void;
}
export default function HomePage({setPage}: HomePageProps){
    const {lobbyId, setLobbyId, lobbyCode, setLobbyCode, player, setPlayer, setPlayers} = useLobby();
    const [message, setMessage] = useState("");
    const [playernameinput, setPlayernameinput] = useState("");
    const [lobbycodeinput, setLobbycodeinput] = useState("");
    async function createLobby(){
        try{
            const res = await fetch(`${API_URL}/api/lobby/`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    }
                }   
            );
            if (!res.ok){
                setMessage("Failed to create lobby");
                return;
            }
            const data = await res.json();
            return (data.lobby.code)
        } 
        catch (error) {
            console.error("Error creating lobby:", error);
            setMessage("An error occurred while creating the lobby");
        }
    }

    async function joinLobby(playername: string, lobbycode: string){
        try{
            const res = await fetch(`${API_URL}/api/lobby/${lobbycode}/join`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json"},
                    body: JSON.stringify({name:playername, initiallife: 40})
                }
            )
            if (!res.ok){
                setMessage("Failed to join lobby");
                return;
            }
            const data = await res.json();
            if (res.ok && data.success) {
                setLobbyId(data.player.lobby_id);
                setLobbyCode(data.lobbyCode);
                setPlayer(data.player)
                const currentplayers = await getPlayersbyLobbyCode(data.lobbyCode)
                if (!currentplayers) return;
                setPlayers(currentplayers)
                setPage("Life")
            }
        } catch (error) {
            console.error("Error joining lobby:", error);
            setMessage(`An error occurred while joining the lobby: ${error}`);
        }
    }
    async function handleCreateLobby(playername: string,){
        const code = await createLobby();
        if (!code) return;
        joinLobby(playername, code);
    }
    useEffect(()=>{
        if(!lobbyId){
            setMessage("No Lobby Found");
            return;
        }
        setMessage("Lobby Code: " + lobbyCode);
    }, [lobbyId]);
    
    return(
        <Container className="pt-5">
            <Row className="pb-5">
                <Col>
                    <Card bg="dark" text="white">
                        <Card.Header>
                            <Card.Title>Lobby Page</Card.Title>
                        </Card.Header>
                        <Card.Body>
                            <Row className="pb-3">
                                <Col>
                                    Enter Name
                                </Col>
                            </Row>
                            <Row className="pb-3">
                                <Col>
                                    <input 
                                    type="text" 
                                    placeholder="Enter Name" 
                                    onChange={(e) => setPlayernameinput(e.target.value)}
                                    />
                                </Col>
                            </Row>
                            <Row className="pb-3">
                                <Col>
                                Join Lobby 
                                </Col>
                            </Row>
                            <Row className="pb-3">
                                <Col>
                                    <input type="text" 
                                    placeholder="Enter Lobby Code" 
                                    onChange={(e) => setLobbycodeinput(e.target.value)}
                                    />
                                </Col>
                            </Row>
                            <Row className="pb-3 gx-2">
                                <Col xs="auto">
                                    <Button
                                    className="w-100 w-md-auto"
                                    style={{ fontSize: "clamp(.4rem,4vw,.8rem)" }}
                                    onClick={()=> handleCreateLobby(playernameinput,)}
                                    >
                                    Create Game
                                    </Button>
                                </Col>

                                <Col xs="auto">
                                    <Button
                                    className="w-100 w-md-auto"
                                    style={{ fontSize: "clamp(.4rem,4vw,.8rem)" }}
                                    onClick={()=> joinLobby(playernameinput, lobbycodeinput)}
                                    >
                                    Join Game
                                    </Button>
                                </Col>
                            </Row>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>
            {message.length > 0 && (
                <Row>
                    <Col>
                        <Card bg="dark" text="white">
                            <Card.Header>
                                <Card.Title>Message</Card.Title>
                            </Card.Header>
                            <Card.Body>
                            <Row>
                                <Col>
                                    {message}
                                </Col>
                            </Row>
                            {player && (
                                <Row>
                                    <Col>
                                        Playing as: {player.name}
                                    </Col>
                                </Row>
                            )}
                            </Card.Body>
                        </Card>
                    </Col>
                </Row>
            )}
        </Container>
    )
}