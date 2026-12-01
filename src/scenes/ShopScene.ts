import Phaser from 'phaser';
import {
  MAX_EQUIPPED_SIDEGRADES,
  Progression,
  SIDEGRADE_NODES,
  type SidegradeNode,
} from '../game/Progression.js';

type ShopData = {
  currentLevelKey?: string;
  progression?: Progression;
  relicsCount?: number;
};

type ButtonWidgets = {
  container: Phaser.GameObjects.Container;
  background: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
};

type VariantButton = {
  variantId: string;
  name: string;
  container: Phaser.GameObjects.Container;
  background: Phaser.GameObjects.Rectangle;
  nameLabel: Phaser.GameObjects.Text;
};

type NodeCard = {
  node: SidegradeNode;
  container: Phaser.GameObjects.Container;
  prereqText: Phaser.GameObjects.Text;
  costText: Phaser.GameObjects.Text;
  buyButton: ButtonWidgets;
  variantButtons: VariantButton[];
};

export class ShopScene extends Phaser.Scene {
  private currentLevelKey: string | null = null;
  private returnProgression: Progression | null = null;
  private relicsCount = 0;
  private progression: Progression;
  private coinText!: Phaser.GameObjects.Text;
  private loadoutText!: Phaser.GameObjects.Text;
  private feedbackText!: Phaser.GameObjects.Text;
  private nodeCards: NodeCard[] = [];

  constructor() {
    super({ key: 'ShopScene' });
    this.progression = new Progression();
  }

  init(data: ShopData): void {
    this.currentLevelKey = data.currentLevelKey ?? null;
    this.returnProgression = data.progression ?? null;
    this.relicsCount = data.relicsCount ?? 0;
  }

  create(): void {
    this.progression = new Progression();
    this.nodeCards = [];

    const { width, height } = this.scale;
    const rowWidth = Math.min(720, width - 48);
    const listTop = 118;
    const footerSpace = 126;
    const gap = 10;
    const nodeIds = Object.keys(SIDEGRADE_NODES);
    const cardHeight = Phaser.Math.Clamp(
      (height - listTop - footerSpace - gap * (nodeIds.length - 1)) / nodeIds.length,
      84,
      120,
    );

    this.add.rectangle(width / 2, height / 2, width, height, 0x050817, 0.96);
    this.add.rectangle(width * 0.21, 14, width * 0.42, 3, 0x67e8f9);
    this.add.rectangle(width * 0.79, 14, width * 0.42, 3, 0xfbbf24);
    this.add.text(width / 2, 38, '✦ SIDEGRADE SHOP', {
      fontFamily: 'Rajdhani, sans-serif',
      fontSize: '30px',
      fontStyle: 'bold',
      color: '#f4f6ff',
      stroke: '#050817',
      strokeThickness: 3,
    }).setOrigin(0.5);

    this.coinText = this.add.text(width / 2, 78, '', {
      fontFamily: 'Rajdhani, sans-serif',
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#fbbf24',
      stroke: '#050817',
      strokeThickness: 2,
    }).setOrigin(0.5);

    this.loadoutText = this.add.text(width / 2, 102, '', {
      fontFamily: 'Rajdhani, sans-serif',
      fontSize: '13px',
      color: '#9fd8ff',
      stroke: '#050817',
      strokeThickness: 2,
    }).setOrigin(0.5);

    nodeIds.forEach((id, index) => {
      this.createNodeCard(id, index, rowWidth, cardHeight, gap, listTop);
    });

    this.feedbackText = this.add.text(width / 2, height - 92, '', {
      fontFamily: 'Rajdhani, sans-serif',
      fontSize: '16px',
      fontStyle: 'bold',
      color: '#fbbf24',
      stroke: '#050817',
      strokeThickness: 2,
    }).setOrigin(0.5);

    const backButton = this.createButton(
      width / 2 - 70,
      height - 62,
      'BACK',
      '#164e63',
      140,
      40,
    );
    backButton.container.on('pointerdown', () => {
      this.playClick();
      this.goBack();
    });

    this.refreshUI();
  }

  private createNodeCard(
    nodeId: string,
    index: number,
    rowWidth: number,
    cardHeight: number,
    gap: number,
    listTop: number,
  ): void {
    const node = SIDEGRADE_NODES[nodeId];
    const x = (this.scale.width - rowWidth) / 2;
    const y = listTop + index * (cardHeight + gap);
    const container = this.add.container(x, y);
    const background = this.add.rectangle(0, 0, rowWidth, cardHeight, 0x0b1030, 0.94)
      .setOrigin(0, 0)
      .setStrokeStyle(2, 0x334155);
    container.add(background);
    container.add(this.add.rectangle(0, 0, 4, cardHeight, 0x67e8f9).setOrigin(0, 0));

    container.add(this.add.text(16, 6, `◆ ${node.name}`, {
      fontFamily: 'Rajdhani, sans-serif',
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#fbbf24',
    }).setOrigin(0, 0));

    container.add(this.add.text(16, 27, node.description, {
      fontFamily: 'Rajdhani, sans-serif',
      fontSize: '10px',
      color: '#c7d2fe',
      wordWrap: { width: 216, useAdvancedWrap: true },
    }).setOrigin(0, 0));

    const prereqText = this.add.text(16, 70, '', {
      fontFamily: 'Rajdhani, sans-serif',
      fontSize: '11px',
      color: '#fbbf24',
    }).setOrigin(0, 0);
    container.add(prereqText);

    // Variant (branch) buttons preview each branch's tradeoff before selection.
    const variantWidth = 158;
    const variantHeight = Math.min(64, cardHeight - 24);
    const variantY = (cardHeight - variantHeight) / 2;
    const variantButtons: VariantButton[] = node.variants.map((variant, variantIndex) => {
      const button = this.createVariantButton(
        container,
        248 + variantIndex * (variantWidth + 8),
        variantY,
        variantWidth,
        variantHeight,
        variant.name,
        variant.description,
      );

      button.container.on('pointerdown', () => {
        this.playClick();
        this.handleVariantPress(node, variant.id);
      });

      return { variantId: variant.id, ...button };
    });

    const buttonWidth = 92;
    const buttonHeight = Math.min(40, cardHeight - 16);
    const costText = this.add.text(
      rowWidth - buttonWidth - 24,
      cardHeight / 2,
      '',
      {
        fontFamily: 'Rajdhani, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#fbbf24',
      },
    ).setOrigin(1, 0.5);
    container.add(costText);

    const buyButton = this.createButton(
      rowWidth - buttonWidth - 12,
      (cardHeight - buttonHeight) / 2,
      'BUY',
      '#111736',
      buttonWidth,
      buttonHeight,
    );
    container.add(buyButton.container);

    buyButton.container.on('pointerdown', () => {
      this.playClick();
      this.handleBuyPress(node);
    });

    this.nodeCards.push({
      node,
      container,
      prereqText,
      costText,
      buyButton,
      variantButtons,
    });
  }

  private createVariantButton(
    card: Phaser.GameObjects.Container,
    x: number,
    y: number,
    width: number,
    height: number,
    name: string,
    effect: string,
  ): { name: string; container: Phaser.GameObjects.Container; background: Phaser.GameObjects.Rectangle; nameLabel: Phaser.GameObjects.Text } {
    const container = this.add.container(x, y);
    const colorNumber = Phaser.Display.Color.HexStringToColor('#0b1030').color;
    const background = this.add.rectangle(0, 0, width, height, colorNumber).setOrigin(0, 0);
    background.setStrokeStyle(2, 0x334155);
    const nameLabel = this.add.text(width / 2, 12, `◇ ${name}`, {
      fontFamily: 'Rajdhani, sans-serif',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#8ea0c9',
    }).setOrigin(0.5);
    const effectLabel = this.add.text(width / 2, 32, effect, {
      fontFamily: 'Rajdhani, sans-serif',
      fontSize: '10px',
      color: '#dddddd',
      wordWrap: { width: width - 16, useAdvancedWrap: true },
      align: 'center',
    }).setOrigin(0.5, 0);

    container.add([background, nameLabel, effectLabel]);
    card.add(container);
    container.setSize(width, height);
    container.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, container.width, container.height),
      Phaser.Geom.Rectangle.Contains,
    );
    container.input!.cursor = 'pointer';

    return { name, container, background, nameLabel };
  }

  private handleBuyPress(node: SidegradeNode): void {
    const check = this.progression.canBuySidegrade(node.id);
    if (this.progression.buySidegrade(node.id)) {
      this.feedbackText
        .setText('MODULE ACQUIRED - EQUIP A VARIANT')
        .setColor('#86efac');
    } else if (check.reason === 'prereq' && node.prereq) {
      this.feedbackText
        .setText(`REQUIRES: ${node.prereq.text}`)
        .setColor('#fbbf24');
    } else if (check.reason === 'owned') {
      this.feedbackText.setText('ALREADY OWNED').setColor('#8ea0c9');
    } else {
      this.feedbackText.setText('NOT ENOUGH COINS').setColor('#f87171');
    }
    this.refreshUI();
  }

  private handleVariantPress(node: SidegradeNode, variantId: string): void {
    const previous = this.progression.getSidegradeState().equipped[node.id];
    if (this.progression.equipSidegrade(node.id, variantId)) {
      const message = previous === variantId
        ? 'MODULE UNEQUIPPED'
        : previous
          ? 'VARIANT SWITCHED'
          : 'MODULE EQUIPPED';
      this.feedbackText.setText(message).setColor('#86efac');
    } else {
      const reason = this.progression.canEquipSidegrade(node.id, variantId).reason;
      this.feedbackText
        .setText(
          reason === 'capacity'
            ? `EQUIP SLOTS FULL (${MAX_EQUIPPED_SIDEGRADES}) - UNEQUIP ONE FIRST`
            : reason === 'notOwned'
              ? 'BUY THE MODULE FIRST'
              : 'CANNOT EQUIP',
        )
        .setColor(reason === 'capacity' ? '#fbbf24' : '#f87171');
    }
    this.refreshUI();
  }

  private createButton(
    x: number,
    y: number,
    text: string,
    color: string,
    width: number,
    height: number,
  ): ButtonWidgets {
    const container = this.add.container(x, y);
    const colorNumber = Phaser.Display.Color.HexStringToColor(color).color;
    const background = this.add.rectangle(0, 0, width, height, colorNumber).setOrigin(0, 0);
    background.setStrokeStyle(2, 0x67e8f9);
    const label = this.add.text(width / 2, height / 2, text, {
      fontFamily: 'Rajdhani, sans-serif',
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#e8ecff',
      stroke: '#050817',
      strokeThickness: 1,
    }).setOrigin(0.5);

    container.add([background, label]);
    container.setSize(width, height);
    container.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, container.width, container.height),
      Phaser.Geom.Rectangle.Contains,
    );
    container.input!.cursor = 'pointer';

    return { container, background, label };
  }

  private refreshUI(): void {
    const saveData = Progression.load();
    const sidegrades = saveData.sidegrades;
    const equippedCount = Object.keys(sidegrades.equipped).length;
    this.coinText.setText(`COINS: ${saveData.totalCoins}`);
    this.loadoutText.setText(
      `MODULES ${equippedCount}/${MAX_EQUIPPED_SIDEGRADES} EQUIPPED`,
    );

    for (const card of this.nodeCards) {
      const owned = sidegrades.owned[card.node.id] === true;
      const equippedVariant = sidegrades.equipped[card.node.id];
      const prereqMet = this.progression.isSidegradePrereqMet(card.node.id);

      if (card.node.prereq && !prereqMet) {
        card.prereqText
          .setText(`REQUIRES: ${card.node.prereq.text}`)
          .setVisible(true)
          .setColor('#ff9955');
      } else {
        card.prereqText.setVisible(false);
      }

      const canAfford = !owned && prereqMet && saveData.totalCoins >= card.node.cost;
      card.costText
        .setText(owned ? 'OWNED' : `${card.node.cost}`)
        .setColor(owned ? '#86efac' : canAfford ? '#fbbf24' : '#8ea0c9');
      card.buyButton.label.setText(owned ? 'OWNED' : prereqMet ? 'BUY' : 'LOCKED');
      const buyColor = Phaser.Display.Color.HexStringToColor(
        !owned && canAfford ? '#164e63' : '#111736',
      ).color;
      card.buyButton.background.setFillStyle(buyColor);
      card.buyButton.background.setStrokeStyle(2, !owned && canAfford ? 0x67e8f9 : 0x334155);
      card.buyButton.container.setAlpha(owned || !prereqMet ? 0.65 : canAfford ? 1 : 0.8);

      for (const variantButton of card.variantButtons) {
        const isEquipped = owned && equippedVariant === variantButton.variantId;
        const fillColor = Phaser.Display.Color.HexStringToColor(
          isEquipped ? '#164e63' : '#0b1030',
        ).color;
        variantButton.background.setFillStyle(fillColor);
        variantButton.background.setStrokeStyle(
          2,
          isEquipped || owned ? 0x67e8f9 : 0x334155,
        );
        variantButton.container.setAlpha(owned ? 1 : 0.7);
        variantButton.nameLabel
          .setText(`${isEquipped ? '✓' : owned ? '◇' : '×'} ${variantButton.name}`)
          .setColor(isEquipped || owned ? '#f4f6ff' : '#8ea0c9');
      }
    }
  }

  private playClick(): void {
    try {
      const audio = this.scene.get('UIScene') as any;
      audio?.audio?.uiClick?.();
    } catch {
      // Sound is optional when the gameplay UI is not running.
    }
  }

  private goBack(): void {
    this.scene.start('VictoryUIScene', {
      currentLevelKey: this.currentLevelKey,
      progression: this.returnProgression,
      relicsCount: this.relicsCount,
    } satisfies ShopData);
  }
}
