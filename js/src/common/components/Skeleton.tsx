import Component from 'flarum/common/Component';

/**
 * Loading skeleton — bloco placeholder com animação shimmer. Substitui
 * o texto "Loading..." plano que aparecia em todas as views.
 */
interface SkeletonAttrs {
  rows?: number;
  variant?: 'list' | 'table' | 'card' | 'form';
  width?: string;
}

export default class Skeleton extends Component<SkeletonAttrs> {
  view() {
    const rows = this.attrs.rows ?? 4;
    const variant = this.attrs.variant ?? 'list';

    if (variant === 'card') {
      return (
        <div className="MarketplaceSkeleton MarketplaceSkeleton--card">
          <div className="MarketplaceSkeleton-block" style={{ height: '160px' }} />
          <div className="MarketplaceSkeleton-block" style={{ width: '60%', height: '18px', marginTop: '12px' }} />
          <div className="MarketplaceSkeleton-block" style={{ width: '40%', height: '14px', marginTop: '8px' }} />
        </div>
      );
    }

    if (variant === 'table') {
      return (
        <div className="MarketplaceSkeleton MarketplaceSkeleton--table">
          <div className="MarketplaceSkeleton-row MarketplaceSkeleton-row--head">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="MarketplaceSkeleton-block" style={{ width: `${15 + i * 12}%`, height: '12px' }} />
            ))}
          </div>
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="MarketplaceSkeleton-row">
              {[1, 2, 3, 4].map((j) => (
                <div key={j} className="MarketplaceSkeleton-block" style={{ width: `${15 + j * 12}%`, height: '14px' }} />
              ))}
            </div>
          ))}
        </div>
      );
    }

    if (variant === 'form') {
      return (
        <div className="MarketplaceSkeleton MarketplaceSkeleton--form">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="MarketplaceSkeleton-formGroup">
              <div className="MarketplaceSkeleton-block" style={{ width: '120px', height: '12px' }} />
              <div className="MarketplaceSkeleton-block" style={{ width: '100%', height: '36px', marginTop: '6px' }} />
            </div>
          ))}
        </div>
      );
    }

    return (
      <div className="MarketplaceSkeleton MarketplaceSkeleton--list" style={{ width: this.attrs.width || '100%' }}>
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="MarketplaceSkeleton-block"
            style={{
              height: '14px',
              marginTop: i ? '12px' : 0,
              width: i === rows - 1 ? '60%' : '100%',
            }}
          />
        ))}
      </div>
    );
  }
}
