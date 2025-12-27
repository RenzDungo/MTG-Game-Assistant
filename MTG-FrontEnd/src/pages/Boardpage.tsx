import { Col, Container, Row, Card, Image, Pagination, Dropdown, Button, DropdownItem, Stack } from "react-bootstrap";
import { useState, useEffect } from "react";
import { useLobby } from "../LobbyContext";
const API_BASE = import.meta.env.VITE_API_URL
import {socket} from "../socket"
interface Card {
  id: string;
  name: string;
  image_small: string;
  image_large: string;
  faces?: { small: string; large: string }[]; // multi-face support
  power: string | null;
  toughness: string | null;
  multiverse_ids: number[];
  prints_search_uri: string;
  flavor_name: string;
  upd_power: string;
  upd_toughness: string;
  player_id: number;
}

export default function BoardPage() {
    const {player,players,} = useLobby();
    const [message,setMessage] = useState("")
    const [delta, setDelta] =useState(1)
    const [playerCards, setPlayerCards] = useState<Record<number,Card[]>>({})
    const [pagebyPlayer, setPagebyPlayer] = useState<Record<number, number>>({})
    const CARDS_PER_PAGE = 10;
    //Get Cards for a Singular Player
    async function getCardsforPlayer(playerid: number) {
        try{
            const res = await fetch(`${API_BASE}/api/card/players/${playerid}/cards`)
            const data = await res.json();
            if (!data.success) {
                setMessage("Failed to get Cards")
                return [];
            }
            return data.cards;
        } catch (error){
            setMessage("Error in gettings Cards for Players")
            return;
        }
    }
    async function getAllCards() {
        const newcards: Record<number,Card[]> ={}
        const newpages: Record<number, number> ={}
        for (const p of players) {
            newcards[p.id] = await getCardsforPlayer(p.id)
            newpages[p.id] = 1
        }
        setPlayerCards(newcards)
        setPagebyPlayer(newpages)
    }

    //Pagination for Cards
    function getPaginatedCards(playerId: number) {
        const cards = playerCards[playerId] ?? [];
        const page = pagebyPlayer[playerId] ?? 1;


        return {
            cards: cards.slice(
                (page-1) * CARDS_PER_PAGE,
                page * CARDS_PER_PAGE
            ),
            totalPages: Math.ceil(cards.length/CARDS_PER_PAGE),
            currentPage: page,
        }
    }
    //Functions for Cards
    async function updatePower(cardId: number, Power:string, delta:number) {
        var updatedpower = Number(Power) + delta;
        if (Number(Power) === null || Number(Power) === 0){
            updatedpower = delta
        }
        try {
            const res = await fetch(`${API_BASE}/api/card/power/${cardId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ upd_power: updatedpower }),
            });

            const json = await res.json();
            if (!json.success) console.error("Failed to update power:", json);
        } catch (err) {
            setMessage("Error Updating Power")
            return
        }
    }
    async function updateToughness(cardId: number, Toughness:string, delta:number) {
        var updatedtoughness = Number(Toughness) + delta;
        if (Number(Toughness) === null || Number(Toughness) === 0){
            updatedtoughness = delta;
        }
        try {
            const res = await fetch(`${API_BASE}/api/card/toughness/${cardId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ upd_toughness: updatedtoughness }),
            });

            const json = await res.json();
            if (!json.success) console.error("Failed to update toughness:", json);
        } catch (err) {
            setMessage("Error Updating Toughness")
            return;
        }
    }
    async function removeCard(cardid: string, playerId: number) {
        const numbercardid = Number(cardid)
        await fetch(`${API_BASE}/api/card/remove/player/${playerId}/card/${numbercardid}`, {
            method: "DELETE",
        });
    }

    //Effect Functions to Load Cards
    useEffect(()=>{
        if (players.length > 0 ){
            getAllCards();
        }
    },[players])

    useEffect(()=>{
        function handleCardAdded({ playerId, card }: any) {
            setPlayerCards((prev) => ({
            ...prev,
            [playerId]: [...(prev[playerId] || []), card],
            }));
        }
            socket.on("cardAdded",handleCardAdded)
            return ()=>{
                socket.off("cardAdded",handleCardAdded)
            }
        })
    useEffect(()=>{
        function handleCardRemoved({ playerId, cardId }: any) {
            setPlayerCards((prev) => ({
            ...prev,
            [playerId]: prev[playerId]?.filter((c) => c.id !== cardId) || [],
            }));
        }
            socket.on("cardRemoved",handleCardRemoved)
            return ()=>{
                socket.off("cardRemoved",handleCardRemoved)
            }
        })
    return(
        <Container className="pt-5">
             {players.map((p) => {
            const { cards, totalPages, currentPage } = getPaginatedCards(p.id);

            return (
            <Card
                key={p.id}
                bg="dark"
                text="light"
                className="mb-4 shadow-sm"
            >
                {/* Player Header */}
                <Card.Header className="fw-bold fs-5 text-center">
                    <Row>
                        <Col>
                        {p.name}
                        </Col>
                    </Row>
                </Card.Header>

                {/* Card Grid */}
                <Card.Body>
                <Row className="g-2 justify-content-center">
                    {cards.map((c) => (
                    <Col
                        key={c.id}
                        xs={6}
                        sm={4}
                        md={3}
                        lg={2}
                        className="d-flex justify-content-center"
                    >
                        <Stack>
                            {player != null && 
                            <Dropdown>
                                <Dropdown.Toggle>Edit Card</Dropdown.Toggle>

                                <Dropdown.Menu>
                                    <Dropdown.Item onClick={()=> updatePower(Number(c.id),c.upd_power,delta)}>Update Power</Dropdown.Item>
                                    <Dropdown.Item onClick={()=> updateToughness(Number(c.id),c.upd_toughness,delta)}>Update Toughness</Dropdown.Item>
                                    <DropdownItem onClick={()=> removeCard(c.id, player.id)}>Remove Card</DropdownItem>
                                </Dropdown.Menu>
                            </Dropdown>
                            }
                        <Image
                        src={c.image_large || c.faces?.[0]?.large}
                        alt={c.name}
                        fluid
                        rounded
                        className="shadow-sm printing-card"
                        style={{ cursor: "pointer" }}
                        />
                        {( c.upd_power !=null || c.upd_toughness != null) && 
                        <div style={{display:'flex', justifyContent:"center", alignContent:"center"}}>
                            <h4> {c.upd_power}/{c.upd_toughness}</h4>
                        </div>
                        }
                        </Stack>
                    </Col>
                    ))}
                </Row>
                </Card.Body>

                {/* Pagination */}
                {totalPages > 1 && (
                <Card.Footer>
                    <Pagination
                    size="sm"
                    className="justify-content-center mb-0"
                    >
                    <Pagination.Prev
                        disabled={currentPage === 1}
                        onClick={() =>
                        setPagebyPlayer((prev) => ({
                            ...prev,
                            [p.id]: currentPage - 1,
                        }))
                        }
                    />

                    <Pagination.Item active>
                        Page {currentPage} of {totalPages}
                    </Pagination.Item>

                    <Pagination.Next
                        disabled={currentPage === totalPages}
                        onClick={() =>
                        setPagebyPlayer((prev) => ({
                            ...prev,
                            [p.id]: currentPage + 1,
                        }))
                        }
                    />
                    </Pagination>
                </Card.Footer>
                )}
            </Card>
            );
        })}
        <Row>
            <Col> <Button onClick={()=> setDelta(delta-1)}>Decrease Delta</Button>
            </Col>
            <Col> {delta}
            </Col>
            <Col> <Button onClick={()=> setDelta(delta+1)}>Increase Delta</Button>
            </Col>
        </Row>
        <Row>
            {message.length > 0 && 
            <Col>
                Error: {message}
            </Col>
            }
        </Row>
        </Container>
    )
}