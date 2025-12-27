import { useEffect, useState } from "react";
import { Col, Container, Row, Card, Button } from "react-bootstrap";
import { useLobby } from "../LobbyContext";
import {socket} from "../socket"
const API_BASE = import.meta.env.VITE_API_URL
export default function LifePage(){
    const {lobbyId, player, players, setPlayer} = useLobby();
    const [lifeTotals, setlifeTotals] =useState<Record<number,number>>({})
    //const [message, setMessage] = useState("")
    function goToNextPlayer() {
        if (!player || players.length === 0) return;

        const index = players.findIndex(p => p.id === player.id);
        const nextIndex = (index + 1) % players.length; // wraps around
        setPlayer(players[nextIndex]);
    }

    function goToPrevPlayer() {
        if (!player || players.length === 0) return;

        const index = players.findIndex(p => p.id === player.id);
        const prevIndex = (index - 1 + players.length) % players.length; // wraps around
        setPlayer(players[prevIndex]);
    }

    const handleDamage = async (targetId:number) => {
        if(!player) return;
        const actorId = player.id
        const delta = -1
        try {
            await fetch(`${API_BASE}/api/events`, {
                method:"POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ lobbyId, actorId, targetId, delta }),
            })
        } catch (err){
            console.error("Server error adding damage:",err)
        }
    }

    const handleHeal = async (targetId: number) => {
        if (!player) return;
        const actorId =player.id;
        const delta = 1;
        try {
            await fetch(`${API_BASE}/api/events`, {
                method:"POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ lobbyId, actorId, targetId, delta }),
            })
        } catch (err){
            console.error("Server error adding damage:",err)
        }
    }
    useEffect(()=>{
        if (!players.length || !lobbyId) {return}
        async function loadLifeTotals() {
            const totals: Record<number, number> = {}
            for (const p of players) {
                const res = await fetch(`${API_BASE}/api/events/life/${lobbyId}/${p.id}`);
                const data = await  res.json();
                totals[p.id] = data.life;
            }
            setlifeTotals(totals);
        }
        loadLifeTotals();
    }, [players, lobbyId])
    useEffect(() => {
        const handleLifeUpdate = ({ playerId, newLife }: {
            playerId: number;
            newLife: number;
        }) => {
            console.log("Received WS event")
            setlifeTotals(prev => ({
            ...prev,
            [playerId]: newLife,
            }));
        };

        socket.on("lifeUpdate", handleLifeUpdate);

        return () => {
            socket.off("lifeUpdate", handleLifeUpdate);
        };
    }, []);
    useEffect(() => {
  if (!lobbyId) return;

  console.log("📨 emitting joinLobby:", lobbyId);
  socket.emit("joinLobby", lobbyId);
}, [lobbyId]);

    return(
        <Container className="pt-5">
            <Row>
                {players.map((p)=> {
                    const life = lifeTotals[p.id] ?? 40;
                    return(
                        <Col key={p.id} xs={12} md={6} className="mb-3" >
                            <Card bg="dark" className="text-center text-white">
                                <Card.Body>
                                    <Card.Title  style={{padding:"2rem", cursor:"pointer"}} onClick={()=> handleHeal(p.id)}>
                                        {p.name}
                                    </Card.Title>
                                    <Card.Title  style={{cursor:"pointer"}} onClick={()=> handleDamage(p.id)}>
                                        {life}
                                    </Card.Title>
                                </Card.Body>
                            </Card>
                        </Col>
                    )
                })}
            </Row>
            <Row>
                <Col>
                    <Card bg="dark" text="white">
                        <Card.Body>
                            <Row>
                                <Col> 
                                    <Button onClick={goToPrevPlayer}>Prev Player</Button>
                                </Col>
                                <Col>
                                    {player && <Card.Text>Playing as: {player.name}</Card.Text>}
                                </Col>
                                <Col> 
                                    <Button onClick={goToNextPlayer}>Next Player</Button>
                                </Col>
                            </Row>
                    </Card.Body>
                    </Card>
                </Col>
            </Row>
        </Container>
    )
}