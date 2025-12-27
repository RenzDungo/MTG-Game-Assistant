import { Table, Col, Container, Row } from "react-bootstrap";
import { useState, useEffect } from "react";
const API_BASE = import.meta.env.VITE_API_URL;
import { useLobby } from "../LobbyContext";
import { socket } from "../socket";
export default function StatsPage() {
    const {players,lobbyId} = useLobby()
    const [totalplayerDamage, settotalPlayerDamage] =useState<Record<number,number>>({})
    const [playerDamage,setPlayerDamage] = useState<Record<number,Record<number,number>>>({})

    async function fetchDamageForPlayer(playerId: number) {
        if (!lobbyId) return;

        const res = await fetch(`${API_BASE}/api/events/damage/${lobbyId}/${playerId}`);
        const json = await res.json();

        if (json.success) {
            settotalPlayerDamage(prev => ({
                ...prev,
                [playerId]: json.damage
            }));
        }
    }
    async function fetchDamageForSinglePlayer(actorId: number,targetId:number) {
        if (!lobbyId) return;
        const res = await fetch(`${API_BASE}/api/events/damage/${lobbyId}/${actorId}?targetId=${targetId}`);
        const json = await res.json();

        if (json.success) {
            setPlayerDamage(prev => ({
                ...prev,
                [actorId]: {
                    ...(prev[actorId] || {}),
                    [targetId]: json.damage
                }
            }))
        }
    }

    useEffect(() => {
    if (!players.length) return;

    players.forEach(actor => {
        players.forEach(target => {
            fetchDamageForSinglePlayer(actor.id, target.id);
        });
    });
    }, [players]);

    useEffect(()=>{
        socket.on("lifeUpdate",()=>{
            players.forEach(actor => {
                players.forEach(target => {
                        fetchDamageForSinglePlayer(actor.id, target.id);
                });
            });
        })
    })
    useEffect(() => {
    if (!players.length) return;

    players.forEach(p => {
        fetchDamageForPlayer(p.id);
    });
}, [players]);
    return(
        <Container className="pt-5">
            <Row>
                <Col>    
                    <Table variant="dark" striped="columns" style={{border:"1px solid black"}}>
                        <thead>
                            <tr>
                                <th style={{border:"1px solid black"}}>Name</th>
                                {players.map(t=>(
                                    <th style={{border:"1px solid black"}} key={t.id} className="text-center">Damage to {t.name}</th>
                                ))}
                                <th className="text-center">Total Damage</th>
                            </tr>
                            {players.map( player => (
                                <tr key={player.id} style={{border:"1px solid black"}}>
                                    <td style={{border:"1px solid black"}}>{player.name}</td>
                                    {players.map(target=>(
                                        <td key={target.id} style={{border:"1px solid black"}} className="text-center">
                                            {player.id === target.id
                                            ? playerDamage[player.id]?.[target.id] ?? "..."
                                            :playerDamage[player.id]?.[target.id] ?? "..."}
                                        </td>
                                    ))}
                                    <td>{totalplayerDamage[player.id] ?? "Loading..."}</td>
                                </tr>
                            ))}
                        </thead>
                    </Table>
                </Col>
            </Row>
        </Container>
    )
}