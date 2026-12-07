# Tarotic Games Collection

A glossary of the terms used across the games in the collection. Implementation details belong in the code, not here.

## Home screen

- **Home screen**: the page that lists every game in the collection and opens the one the player picks.
- **Stack**: the pile of game boxes on the home screen, seen from the side.
- **Game box**: one game's entry in the stack. Its look matches what the game really comes in: a board-game box, a deck of cards, or a puzzle book. A game with no physical form (Minesweeper) gets an invented board-game box. Game boxes are kept close to one size; the look matters more than real-world proportions.
- **Deck**: the game box for games played with an ordinary deck of cards (Klondike, Spider and Golf). Its spine shows the card edges, and its lid is the top card's back.
- **Puzzle book**: the game box for Sudoku and Cryptogram.
- **Spine**: the side of a game box visible in the stack. Shows the game's name.
- **Lid**: the face of a game box carrying its art. The art is an original design that suggests the game, never a copy of a commercial product's box.
- **Lid panel**: the area beside the stack (above it on narrow screens) showing the lid and description of the game box most recently pointed at, tapped or reached by keyboard.

## Yahtzee

- **Turn**: one player's sequence of up to three rolls, ending when they score a category.
- **Roll**: one throw of the dice that are not held.
- **Hold**: keeping a die between rolls so the next roll leaves it unchanged.
- **Category**: one of the 13 scoring lines on the scorecard.
- **Scorecard**: the full sheet of categories for one game.
- **Upper bonus**: the 35 points awarded when the upper section totals 63 or more.
- **Yahtzee**: five matching dice, scored in the Yahtzee category.
- **Joker**: the rule that lets a further Yahtzee score in another category once the Yahtzee category has been filled with 50.

## Klondike

- **Tableau**: the seven columns of cards in play. Each column is built down in alternating colours.
- **Foundation**: one of four piles, one per suit, built up from Ace to King.
- **Stock**: the face-down cards that have not yet been drawn.
- **Waste**: the face-up cards drawn from the stock. Only its top card can be played.
- **Draw count**: how many cards each stock click turns over to the waste, either 1 or 3.
- **Redeal**: turning the waste back over into the stock once the stock is empty. Unlimited.
- **Run**: a sequence of face-up tableau cards, each one rank lower and the opposite colour of the one above, that moves as one unit.
- **Deal number**: the number that fixes which shuffle a game uses, so the same game can be replayed.
- **Auto-complete**: moving every remaining card to the foundations, offered once the stock is empty and every tableau card is face up.

## Farkle

- **Farkle turn**: one player's run of rolls, ending when they bank or roll a Farkle. Not to be confused with the Yahtzee **Turn**.
- **Roll**: one throw of the dice that are not kept. Shared with Yahtzee.
- **Scoring selection**: the dice a player keeps from a roll. Only valid scoring groups can be kept.
- **Turn score**: points accumulated in the current Farkle turn that are not yet banked.
- **Bank**: end the Farkle turn and add the turn score to the player's total.
- **Farkle**: a roll with no scoring dice. The player loses the turn score and their turn ends.
- **Hot dice**: when every die has been kept in scoring selections, the player may roll all six dice again.
- **Opening minimum**: the 500-point minimum a player must bank on their first bank of the game. Later banks have no minimum.
- **Target score**: 10,000 points. The first player to reach it triggers a final round.
- **Final round**: one last Farkle turn for each other player after someone reaches the target score.

## Battleship

- **Board**: the 10×10 grid of cells belonging to one side. Each side has one board.
- **Ship**: a named piece placed in a straight line on a board. The five ships are Carrier (5), Battleship (4), Cruiser (3), Submarine (3) and Destroyer (2).
- **Fleet**: the five ships one side owns.
- **Shot**: one attack on a cell of the opponent's board.
- **Hit**: a shot that lands on a ship cell.
- **Miss**: a shot that lands on empty water.
- **Sunk**: a ship whose every cell has been hit.
- **Round**: one shot by the player followed by one shot by the computer. Not to be confused with the Yahtzee **Turn** or the Farkle **Farkle turn**.
- **Difficulty**: the level of the computer opponent (Easy, Medium or Hard). It changes how the computer chooses its shots and nothing else; the rules are the same at every level.

## Cryptogram

- **Cryptogram**: a puzzle in which a quote is written with each letter replaced by a different letter, using one fixed key for the whole puzzle.
- **Quote**: the plain text a cryptogram is built from, taken from the game's bundled list.
- **Key**: the letter-for-letter mapping that encodes a quote. Chosen at random for each puzzle. Every letter is changed; no letter encodes to itself.
- **Cipher letter**: a letter as it appears in the encoded text. Only letters are encoded; spaces and punctuation are shown unchanged.
- **Guess**: the plain letter a player has entered against a cipher letter.
- **Check**: the player's request to mark every guess as right or wrong. Wrong guesses are only flagged when Check is pressed. A Check that finds at least one wrong guess costs 25 points.
- **Hint**: revealing the correct letter for one cipher letter. Costs 25 points. Reveals the selected cipher letter if one is selected, otherwise a random unrevealed one.
- **Solve**: every cipher letter has a correct guess, confirmed by Check. Shows the quote's author.
- **Score**: starts at 1,000 points and drops by one point per second from the first keystroke or click, floored at zero, less 25 points for each hint and each penalised Check.
- **Best score**: the highest score a player has achieved for a quote, kept per browser.

## Golf

- **Grid**: the six cards in front of the player, laid out as two rows of three. Each **column** is a top and a bottom card.
- **Column**: one vertical pair of grid cards.
- **Pair**: the two cards in one column that share a rank. Suits do not matter. A pair scores 0.
- **Stock**: the face-down cards not yet drawn. Empties into a new stock from the discard pile.
- **Discard pile**: the face-up cards discarded so far. Only its top card can be drawn.
- **Hand**: the one card drawn during a turn, before it is placed or discarded.
- **Turn**: one draw, followed by either a swap into the grid or a discard and a flip.
- **Swap**: placing the card in hand into a grid position. The card it replaces goes face up onto the discard pile.
- **Round**: one deal of the grid, ending once all six grid cards are face up.
- **Deal number**: the number that fixes a game's shuffles, so the same game can be replayed.

## Minesweeper

- **Board**: the grid of cells for one game. Its size and mine count are set by the **difficulty**.
- **Difficulty**: one of three presets, Beginner (9×9, 10 mines), Intermediate (16×16, 40 mines) or Expert (30×16, 99 mines).
- **Cell**: one square of the board. It holds either a mine or a safe cell, and is either hidden, revealed or flagged.
- **Mine**: a cell that ends the game when revealed.
- **Safe cell**: a cell without a mine.
- **Flag**: a player's mark on a hidden cell showing it is thought to hold a mine. It does not change the cell's contents.
- **Mine counter**: the number of mines on the board minus the number of flags placed. It can go negative.
- **Number cell**: a revealed safe cell showing how many of its adjacent cells hold mines.
- **Clear cell**: a revealed safe cell with no adjacent mines. Revealing one also reveals its neighbours, and so on across connected clear cells.
- **Reveal**: opening a hidden cell. Revealing a mine loses the game.
- **Chord**: clicking a revealed number cell whose adjacent flags match its number, which reveals its other hidden neighbours. If a flag is wrong, the chord can reveal a mine and lose the game.
- **First click**: the player's first reveal. It is always a safe cell, and mines are placed only after it.
- **Deal number**: the number that fixes a game's mine layout, so the same game can be replayed. Shown on the board and can be entered to start that deal.
- **Win**: every safe cell is revealed. Flags do not need to match mines.
- **Loss**: a mine is revealed. All mines are then shown.

## Don't Draw Shadows

- **Row**: the cards a player has drawn this turn.
- **Shadow**: a drawn card whose rank is already in the row. It ends the turn with no points and no coins, unless a lantern banishes it.
- **Lantern**: an Ace or Joker. Each lantern in the row banishes one shadow, then is spent.
- **Banished**: a shadow set aside by a lantern. It scores nothing and goes to the discard with the row.
- **Curse**: once per turn after banking, paying a Cabinet card's price + 4¢ to put it in the opponent's discard. It hurts only when the opponent already owns that rank.
- **Bank**: stop drawing and score the row: 1 point per card, J/Q/K 2. Shared with Farkle.
- **Curio Cabinet**: the shared market of 5 face-up cards, bought with the coins from a banked row.
- **Lurk**: how many cards of a row card's rank remain in the player's draw pile.
- **Shadow chance**: the share of the draw pile that would cast a shadow on the next draw.
- **The Ghost**: the computer opponent.

