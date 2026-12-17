// Início: listas do rider (input list, saídas e bandejas)
// Parte da tela index.html (etapa 6: telas em módulos). Script comum: as partes dividem as mesmas variáveis globais
// e são carregadas na ordem em que aparecem na página.
                                                                                                                                                                                                                            let INPUT = [
[1, "BB (Bumbo)", "Sennheiser E602", "Direto", "BATERIA"],
[2, "CX (Caixa)", "Sennheiser E904", "Clamp", "BATERIA"],
[3, "HH (Hi-Hat)", "Sennheiser E904", "Clamp", "BATERIA"],
[4, "T1 (Tom 1)", "Sennheiser E904", "Clamp", "BATERIA"],
[5, "T2 (Tom 2)", "Sennheiser E904", "Clamp", "BATERIA"],
[6, "T3 (Tom 3)", "Sennheiser E904", "Clamp", "BATERIA"],
[7, "OH L (Overhead L)", "Sennheiser E614", "Pedestal Grande", "BATERIA"],
[8, "OH R (Overhead R)", "Sennheiser E614", "Pedestal Grande", "BATERIA"],
[9, "SURDO", "Sennheiser E614", "Clamp", "PERCUSSÃO"],
[10, "TANTAN", "Sem Fio", "Pedestal Médio", "PERCUSSÃO"],
[11, "PANDEIRO 1", "Sem Fio", "Clamp", "PERCUSSÃO"],
[12, "RECO", "Sem Fio", "Clamp", "PERCUSSÃO"],
[13, "CAIXA PERC", "Shure SM57", "Pedestal Médio", "PERCUSSÃO"],
[14, "CONGA HI", "Shure SM57", "Pedestal Médio", "PERCUSSÃO"],
[15, "CONGA LO", "Shure SM57", "Pedestal Médio", "PERCUSSÃO"],
[16, "BACURINHA", "Shure SM57", "Pedestal Médio", "PERCUSSÃO"],
[17, "BASS (Baixo)", "Sem Fio", "Linha", "HARMONIA"],
[18, "CAVACO", "Sem Fio", "Linha", "HARMONIA"],
[19, "VIOLÃO", "Sem Fio", "Linha", "HARMONIA"],
[20, "BANJO", "Sem Fio", "Linha", "HARMONIA"],
[21, "TECLADO VS L", "Linha / DI", "Linha", "TECLADO/VS"],
[22, "TECLADO VS R", "Linha / DI", "Linha", "TECLADO/VS"],
[23, "CORO", "Linha", "Linha", "TECLADO/VS"],
[24, "VZ VINI – CANTOR", "Sem Fio", "Pedestal Grande", "VOZES"],
[25, "VZ PEDRO – SURDO", "Sem Fio", "Pedestal Grande", "VOZES"],
[26, "VZ NENEM – PANDEIRO", "Sem Fio", "Pedestal Grande", "VOZES"],
[27, "VZ PEDIGREE – BANJO", "Sem Fio", "Pedestal Grande", "VOZES"],
[28, "VZ MAGRÃO – PRINCIPAL", "Sem Fio", "Pedestal Grande", "VOZES"],
[29, "OFF MAGRÃO", "Shure SM57", "Linha", "COMUNICAÇÃO"],
[30, "OFF DIEGO", "Sem Fio", "Linha", "COMUNICAÇÃO"],
[31, "OFF PRODUÇÃO", "Sem Fio", "Pedestal Grande", "COMUNICAÇÃO"],
[32, "OFF DIREÇÃO", "Linha", "Pedestal Grande", "COMUNICAÇÃO"],
[33, "CLICK", "Linha", "Linha", "CLICK/TIME"],
[34, "REGÊNCIA", "Linha", "Linha", "CLICK/TIME"],
[35, "OFF ROADIE 1", "Shure SM58", "Pedestal Grande", "COMUNICAÇÃO"],
[36, "OFF TÉCNICA", "Shure SM58", "Linha", "COMUNICAÇÃO"],
[37, "OFF ROADIE 2", "Shure SM58", "Pedestal Grande", "COMUNICAÇÃO"],
[38, "TIME CODE", "Linha", "Linha", "CLICK/TIME"]
];
                                                                                                                                                                                                                            let OUTPUT = [
[1, "SURDO – VOZ", "IN EAR"],
[2, "RECO – VOZ", "IN EAR"],
[3, "BANJO – VOZ", "IN EAR"],
[4, "PANDEIRO – VOZ", "IN EAR"],
[5, "CANTOR – VOZ", "IN EAR"],
[6, "CAVACO", "IN EAR"],
[7, "VIOLÃO", "IN EAR"],
[8, "PERCUSSÃO", "IN EAR"],
[9, "STD BY", "POWER PLAY"],
[10, "BAIXO", "IN EAR"],
[11, "BATERA", "POWER PLAY"],
[12, "PRODUÇÃO", "IN EAR (3 bodypacks)"],
[13, "ILUMINADOR", "IN EAR"]
];
                                                                                                                                                                                                                            let BANDEJAS = [
 {nome:"Bandeja 1 · Bateria & Bass (10 vias)",ch:[["BB",1],["CX",2],["HH",3],["T1",4],["T2",5],["T3",6],["OH L",7],["OH R",8],["BASS",17],["OFF ROADIE 2",37]]},
 {nome:"Bandeja 2 · Percussão & Roadie (6 vias)",ch:[["SURDO",9],["CAIXA PERC",13],["CONGA HI",14],["CONGA LO",15],["BACURINHA",16],["OFF ROADIE 1",35]]},
 {nome:"Bandeja 3 · Harmonia, VS, Com. & TC (10 vias)",ch:[["CAVACO",18],["VIOLÃO",19],["BANJO",20],["TECLADO VS L",21],["TECLADO VS R",22],["CORO",23],["OFF DIREÇÃO",32],["CLICK",33],["REGÊNCIA",34],["TIME CODE",38]]}
];

